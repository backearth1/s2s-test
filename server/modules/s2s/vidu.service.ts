import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';

import {
  S2S_IDLE_MOTION_DEFAULT_ENABLED,
  S2S_IDLE_MOTION_INTERVAL_DEFAULT,
  S2S_IDLE_MOTION_INTERVAL_MAX,
  S2S_IDLE_MOTION_INTERVAL_MIN,
  S2S_IDLE_MOTION_REST_DEFAULT,
  S2S_IDLE_MOTION_REST_MAX,
  S2S_IDLE_MOTION_REST_MIN,
  S2S_IDLE_MOTION_SOURCE_DEFAULT,
  isS2SIdleMotionSource,
  isS2SViduModel,
  type S2SAvatar,
  type S2SAvatarListResponse,
  type S2STestResult,
  type S2SViduModel,
  type ViduSessionCredentials,
} from '@shared/api.interface';

import { normalizeHost, type S2SConfigRow } from './s2s-config.service';

const CREATE_TIMEOUT_MS = 120000;
const DEFAULT_TIMEOUT_MS = 15000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === 'string' ? value.trim() : '';
}

function clampInteger(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { raw: text.slice(0, 500) };
  }
}

@Injectable()
export class ViduService {
  private readonly logger = new Logger(ViduService.name);

  private requireKey(row: S2SConfigRow): string {
    const key = row.viduApiKey?.trim();
    if (!key) {
      throw new BadGatewayException('未配置 Vidu API Key，请先在配置页填写');
    }
    return key;
  }

  private async request(
    row: S2SConfigRow,
    path: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<unknown> {
    const key = this.requireKey(row);
    const host = normalizeHost(row.viduHost);
    const url = `https://${host}${path}`;
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        headers: {
          Authorization: `Token ${key}`,
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Vidu 请求失败 ${path}`, message);
      throw new BadGatewayException(`Vidu 请求失败：${message.slice(0, 200)}`);
    }
    const payload = await readJson(response);
    if (!response.ok) {
      const detail = JSON.stringify(payload).slice(0, 400);
      this.logger.warn(`Vidu ${path} -> ${response.status} ${detail}`);
      throw new BadGatewayException(`Vidu 返回 ${response.status}：${detail}`);
    }
    return payload;
  }

  async createComponent(
    row: S2SConfigRow,
    avatarId: string,
    model: S2SViduModel,
    options: {
      idleMotions?: string[];
      idleMotionEnabled?: boolean;
      idleMotionSource?: string;
      idleMotionInterval?: number;
      idleMotionRestAfter?: number;
    } = {},
  ): Promise<ViduSessionCredentials> {
    const selectedModel = model.trim();
    if (!isS2SViduModel(selectedModel)) {
      throw new BadRequestException(
        '数字人模型无效，请在页面重新选择 S2 或 S3',
      );
    }
    const idleMotions = (options.idleMotions ?? [])
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item.length <= 200)
      .slice(0, 50);
    const idleMotionEnabled =
      options.idleMotionEnabled ?? S2S_IDLE_MOTION_DEFAULT_ENABLED;
    const requestedSource = isS2SIdleMotionSource(options.idleMotionSource ?? '')
      ? options.idleMotionSource
      : S2S_IDLE_MOTION_SOURCE_DEFAULT;
    const idleMotionSource =
      requestedSource !== 'default' && idleMotions.length === 0
        ? 'default'
        : requestedSource;
    const motionInterval = clampInteger(
      options.idleMotionInterval,
      S2S_IDLE_MOTION_INTERVAL_MIN,
      S2S_IDLE_MOTION_INTERVAL_MAX,
      S2S_IDLE_MOTION_INTERVAL_DEFAULT,
    );
    const restAfterMotion = clampInteger(
      options.idleMotionRestAfter,
      S2S_IDLE_MOTION_REST_MIN,
      S2S_IDLE_MOTION_REST_MAX,
      S2S_IDLE_MOTION_REST_DEFAULT,
    );
    const scheduling = {
      motion_interval: motionInterval,
      rest_after_motion: restAfterMotion,
    };
    const hasIdleMotionConfig =
      options.idleMotionEnabled !== undefined ||
      options.idleMotionSource !== undefined ||
      options.idleMotionInterval !== undefined ||
      options.idleMotionRestAfter !== undefined ||
      idleMotions.length > 0;
    const body: Record<string, unknown> = {
      model: selectedModel,
      avatar_id: avatarId,
      moderation: 'disabled',
      managed_rtc: { provider: 'artc' },
    };
    if (hasIdleMotionConfig) {
      if (!idleMotionEnabled) {
        body.idle_motion = { enabled: false };
      } else if (idleMotionSource === 'default') {
        body.idle_motion = {
          enabled: true,
          source: 'default',
          scheduling,
        };
      } else {
        body.idle_motion = {
          enabled: true,
          source: idleMotionSource,
          recommend: 'random',
          motions: idleMotions.map((content) => ({ content })),
          scheduling,
        };
      }
    }
    const payload = await this.request(
      row,
      '/live/s_avatar/component',
      { method: 'POST', body: JSON.stringify(body) },
      CREATE_TIMEOUT_MS,
    );
    const root = isRecord(payload) ? payload : {};
    const live = isRecord(root.live) ? root.live : {};
    const liveId = readString(live, 'id') || readString(root, 'live_id');
    const clientSecret =
      readString(root, 'client_secret') || readString(live, 'client_secret');
    const rtcRaw = isRecord(root.rtc)
      ? root.rtc
      : isRecord(root.managed_rtc)
        ? root.managed_rtc
        : {};

    if (!liveId) {
      throw new BadGatewayException('Vidu 创建会话未返回 live_id');
    }
    if (!clientSecret) {
      throw new BadGatewayException('Vidu 创建会话未返回 client_secret，无法建立浏览器喂流');
    }
    const token = readString(rtcRaw, 'token');
    if (!token) {
      throw new BadGatewayException('Vidu 创建会话未返回 ARTC token');
    }

    const expireRaw = rtcRaw.token_expire_at ?? rtcRaw.tokenExpireAt;
    let expireAt = '';
    if (typeof expireRaw === 'number') {
      expireAt = new Date(expireRaw * 1000).toISOString();
    } else if (typeof expireRaw === 'string') {
      expireAt = expireRaw;
    }

    return {
      liveId,
      wsUrl: `wss://${normalizeHost(row.viduHost)}/live/v1/external-lives/${encodeURIComponent(liveId)}/stream`,
      clientSecret,
      rtc: {
        provider: readString(rtcRaw, 'provider') || 'artc',
        appId: readString(rtcRaw, 'app_id'),
        channelId: readString(rtcRaw, 'channel_id'),
        userId: readString(rtcRaw, 'user_id'),
        renderUid:
          readString(root, 'render_uid') ||
          readString(rtcRaw, 'render_uid') ||
          readString(live, 'render_uid'),
        token,
        expireAt,
      },
    };
  }

  async listAvatars(row: S2SConfigRow): Promise<S2SAvatarListResponse> {
    const payload = await this.request(
      row,
      '/live/v1/avatars?pager.page=0&pager.pagesz=100',
      { method: 'GET' },
      DEFAULT_TIMEOUT_MS,
    );
    const root = isRecord(payload) ? payload : {};
    const source = Array.isArray(root.items)
      ? root.items
      : Array.isArray(root.avatars)
        ? root.avatars
        : Array.isArray(root.data)
          ? root.data
          : [];
    const items: S2SAvatar[] = [];
    for (const entry of source) {
      if (!isRecord(entry)) {
        continue;
      }
      const id =
        readString(entry, 'id') ||
        readString(entry, 'avatar_id') ||
        readString(entry, 'avatarId');
      if (!id) {
        continue;
      }
      const image = isRecord(entry.image) ? entry.image : {};
      items.push({
        id,
        name: readString(entry, 'name') || readString(entry, 'title') || id,
        coverUrl:
          readString(entry, 'image_uri') ||
          readString(image, 'image_uri') ||
          readString(entry, 'cover_url') ||
          readString(entry, 'cover') ||
          readString(entry, 'image_url') ||
          readString(entry, 'imageUrl'),
        status: readString(entry, 'status'),
      });
    }
    return { items };
  }

  async testConnection(row: S2SConfigRow): Promise<S2STestResult> {
    const startedAt = Date.now();
    try {
      const payload = await this.request(
        row,
        '/ent/v2/credits?show_detail=false',
        { method: 'GET' },
        DEFAULT_TIMEOUT_MS,
      );
      const detail = JSON.stringify(payload).slice(0, 300);
      return {
        ok: true,
        message: 'Vidu 凭证可用',
        detail,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        message: 'Vidu 凭证不可用',
        detail: message.slice(0, 300),
        latencyMs: Date.now() - startedAt,
      };
    }
  }
}
