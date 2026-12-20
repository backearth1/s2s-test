import { createHash } from 'node:crypto';

import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { eq } from 'drizzle-orm';

import { s2sConfig } from '@server/database/schema';
import {
  S2S_IDLE_MOTION_SOURCE_DEFAULT,
  isS2SIdleMotionSource,
  qwenRealtimeVoiceRejection,
  type S2SConfigView,
  type UpdateS2SConfigRequest,
} from '@shared/api.interface';

const CONFIG_SCOPE = 'default';
const USER_SCOPE_PREFIX = 'user:';
const MAX_SCOPE_LENGTH = 32;

function userConfigScope(userId: string): string {
  const raw = `${USER_SCOPE_PREFIX}${userId.trim()}`;
  if (raw.length <= MAX_SCOPE_LENGTH) {
    return raw;
  }
  const digest = createHash('sha256').update(userId).digest('hex').slice(0, 24);
  return `${USER_SCOPE_PREFIX}${digest}`;
}

interface UserKeyOwnership {
  vidu: boolean;
  qwen: boolean;
  llm: boolean;
  minimax: boolean;
}

export type S2SConfigRow = typeof s2sConfig.$inferSelect;

function extractPostgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const record = current as Record<string, unknown>;
    if (typeof record.code === 'string') {
      return record.code;
    }
    current = record.cause;
  }
  return undefined;
}

export function normalizeHost(value: string): string {
  const host = value
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .trim();
  return host || 'api.vidu.cn';
}

@Injectable()
export class S2sConfigService {
  private readonly logger = new Logger(S2sConfigService.name);

  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private async findRowByScope(scope: string): Promise<S2SConfigRow | null> {
    const rows = await this.db
      .select()
      .from(s2sConfig)
      .where(eq(s2sConfig.configScope, scope))
      .limit(1);
    return rows[0] ?? null;
  }

  private async getDefaultRow(): Promise<S2SConfigRow> {
    const existing = await this.findRowByScope(CONFIG_SCOPE);
    if (existing) {
      return existing;
    }
    try {
      const inserted = await this.db
        .insert(s2sConfig)
        .values({
          configScope: CONFIG_SCOPE,
        })
        .returning();
      return inserted[0];
    } catch (error) {
      if (extractPostgresErrorCode(error) === '23505') {
        const raced = await this.findRowByScope(CONFIG_SCOPE);
        if (raced) {
          return raced;
        }
      }
      this.logger.error('读取 S2S 配置失败', String(error));
      throw error;
    }
  }

  private async findUserRow(userId?: string): Promise<S2SConfigRow | null> {
    if (!userId?.trim()) {
      return null;
    }
    return this.findRowByScope(userConfigScope(userId));
  }

  private mergeRow(
    base: S2SConfigRow,
    override: S2SConfigRow | null,
  ): S2SConfigRow {
    if (!override) {
      return base;
    }
    return {
      ...base,
      viduApiKey: override.viduApiKey ?? base.viduApiKey,
      qwenApiKey: override.qwenApiKey ?? base.qwenApiKey,
      llmApiKey: override.llmApiKey ?? base.llmApiKey,
      minimaxApiKey: override.minimaxApiKey ?? base.minimaxApiKey,
    };
  }

  async getRow(userId?: string): Promise<S2SConfigRow> {
    const base = await this.getDefaultRow();
    const override = await this.findUserRow(userId);
    return this.mergeRow(base, override);
  }

  async getConfigView(userId?: string): Promise<S2SConfigView> {
    const base = await this.getDefaultRow();
    const override = await this.findUserRow(userId);
    return this.toView(this.mergeRow(base, override), {
      vidu: Boolean(override?.viduApiKey),
      qwen: Boolean(override?.qwenApiKey),
      llm: Boolean(override?.llmApiKey),
      minimax: Boolean(override?.minimaxApiKey),
    });
  }

  private async ensureUserRow(userId: string): Promise<S2SConfigRow> {
    const scope = userConfigScope(userId);
    const existing = await this.findRowByScope(scope);
    if (existing) {
      return existing;
    }
    try {
      const inserted = await this.db
        .insert(s2sConfig)
        .values({
          configScope: scope,
        })
        .returning();
      return inserted[0];
    } catch (error) {
      if (extractPostgresErrorCode(error) === '23505') {
        const raced = await this.findRowByScope(scope);
        if (raced) {
          return raced;
        }
      }
      this.logger.error('创建用户配置失败', String(error));
      throw error;
    }
  }

  toView(
    row: S2SConfigRow,
    own: UserKeyOwnership = {
      vidu: false,
      qwen: false,
      llm: false,
      minimax: false,
    },
  ): S2SConfigView {
    return {
      viduApiKeySet: Boolean(row.viduApiKey),
      viduApiKeyOwn: own.vidu,
      qwenSite: row.qwenSite,
      viduHost: row.viduHost,
      avatarId: row.avatarId ?? '',
      avatarLabel: row.avatarLabel ?? '',
      qwenApiKeySet: Boolean(row.qwenApiKey),
      qwenApiKeyOwn: own.qwen,
      llmApiKeySet: Boolean(row.llmApiKey),
      llmApiKeyOwn: own.llm,
      llmBaseUrl: row.llmBaseUrl,
      llmModel: row.llmModel,
      minimaxApiKeySet: Boolean(row.minimaxApiKey),
      minimaxApiKeyOwn: own.minimax,
      minimaxBaseUrl: row.minimaxBaseUrl,
      minimaxTtsModel: row.minimaxTtsModel,
      qwenWorkspace: row.qwenWorkspace ?? '',
      qwenRegion: row.qwenRegion,
      qwenModel: row.qwenModel,
      qwenVoice: row.qwenVoice,
      qwenTemperature: Number(row.qwenTemperature ?? 0.2),
      persona: row.persona ?? '',
      actionEnabled: row.actionEnabled,
      actionMaxPerReply: 1,
      idleMotionEnabled: row.idleMotionEnabled,
      idleMotionSource: isS2SIdleMotionSource(row.idleMotionSource)
        ? row.idleMotionSource
        : S2S_IDLE_MOTION_SOURCE_DEFAULT,
      idleMotionInterval: row.idleMotionInterval,
      idleMotionRestAfter: row.idleMotionRestAfter,
      jitterMs: row.jitterMs,
      ready: {
        vidu: Boolean(row.viduApiKey),
        qwen: Boolean(
          row.qwenApiKey && (row.qwenSite === 'qwencloud' || row.qwenWorkspace),
        ),
        llm: Boolean(row.llmApiKey && row.llmBaseUrl && row.llmModel),
        tts: Boolean(
          row.minimaxApiKey && row.minimaxBaseUrl && row.minimaxTtsModel,
        ),
        avatar: Boolean(row.avatarId),
      },
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
    };
  }

  async update(
    dto: UpdateS2SConfigRequest,
    userId?: string,
  ): Promise<S2SConfigView> {
    const base = await this.getDefaultRow();
    let override = await this.findUserRow(userId);
    const basePatch: Partial<typeof s2sConfig.$inferInsert> = {};
    const keyPatch: Partial<
      Pick<
        typeof s2sConfig.$inferInsert,
        'viduApiKey' | 'qwenApiKey' | 'llmApiKey' | 'minimaxApiKey'
      >
    > = {};

    if (dto.viduApiKey !== undefined && dto.viduApiKey.trim() !== '') {
      keyPatch.viduApiKey = dto.viduApiKey.trim();
    }
    if (dto.clearViduApiKey) {
      keyPatch.viduApiKey = null;
    }
    if (dto.qwenApiKey !== undefined && dto.qwenApiKey.trim() !== '') {
      keyPatch.qwenApiKey = dto.qwenApiKey.trim();
    }
    if (dto.clearQwenApiKey) {
      keyPatch.qwenApiKey = null;
    }
    if (dto.llmApiKey !== undefined && dto.llmApiKey.trim() !== '') {
      keyPatch.llmApiKey = dto.llmApiKey.trim();
    }
    if (dto.clearLlmApiKey) {
      keyPatch.llmApiKey = null;
    }
    if (dto.minimaxApiKey !== undefined && dto.minimaxApiKey.trim() !== '') {
      keyPatch.minimaxApiKey = dto.minimaxApiKey.trim();
    }
    if (dto.clearMinimaxApiKey) {
      keyPatch.minimaxApiKey = null;
    }
    if (dto.llmBaseUrl !== undefined && dto.llmBaseUrl.trim() !== '') {
      basePatch.llmBaseUrl = dto.llmBaseUrl.trim().replace(/\/+$/u, '');
    }
    if (dto.llmModel !== undefined && dto.llmModel.trim() !== '') {
      basePatch.llmModel = dto.llmModel.trim();
    }
    if (dto.minimaxBaseUrl !== undefined && dto.minimaxBaseUrl.trim() !== '') {
      basePatch.minimaxBaseUrl = dto.minimaxBaseUrl.trim().replace(/\/+$/u, '');
    }
    if (dto.minimaxTtsModel !== undefined && dto.minimaxTtsModel.trim() !== '') {
      basePatch.minimaxTtsModel = dto.minimaxTtsModel.trim();
    }
    if (dto.viduHost !== undefined && dto.viduHost.trim() !== '') {
      basePatch.viduHost = normalizeHost(dto.viduHost);
    }
    if (dto.avatarId !== undefined) {
      basePatch.avatarId = dto.avatarId.trim() || null;
    }
    if (dto.avatarLabel !== undefined) {
      basePatch.avatarLabel = dto.avatarLabel.trim() || null;
    }
    if (dto.qwenSite !== undefined) {
      basePatch.qwenSite = dto.qwenSite;
    }
    if (dto.qwenWorkspace !== undefined) {
      basePatch.qwenWorkspace = dto.qwenWorkspace.trim() || null;
    }
    if (dto.qwenRegion !== undefined) {
      basePatch.qwenRegion = dto.qwenRegion;
    }
    if (dto.qwenModel !== undefined && dto.qwenModel.trim() !== '') {
      basePatch.qwenModel = dto.qwenModel.trim();
    }
    if (dto.qwenVoice !== undefined && dto.qwenVoice.trim() !== '') {
      const voice = dto.qwenVoice.trim();
      const voiceError = qwenRealtimeVoiceRejection(voice);
      if (voiceError) {
        throw new BadRequestException(voiceError);
      }
      basePatch.qwenVoice = voice;
    }
    if (dto.qwenTemperature !== undefined) {
      basePatch.qwenTemperature = dto.qwenTemperature.toFixed(2);
    }
    if (dto.persona !== undefined) {
      basePatch.persona = dto.persona.trim() || null;
    }
    if (dto.actionEnabled !== undefined) {
      basePatch.actionEnabled = dto.actionEnabled;
    }
    if (dto.actionMaxPerReply !== undefined) {
      if (dto.actionMaxPerReply !== 1) {
        throw new BadRequestException('每轮必须且只能执行 1 个动作，actionMaxPerReply 固定为 1');
      }
      basePatch.actionMaxPerReply = 1;
    }
    if (dto.idleMotionEnabled !== undefined) {
      basePatch.idleMotionEnabled = dto.idleMotionEnabled;
    }
    if (dto.idleMotionSource !== undefined) {
      basePatch.idleMotionSource = dto.idleMotionSource;
    }
    if (dto.idleMotionInterval !== undefined) {
      basePatch.idleMotionInterval = dto.idleMotionInterval;
    }
    if (dto.idleMotionRestAfter !== undefined) {
      basePatch.idleMotionRestAfter = dto.idleMotionRestAfter;
    }
    if (dto.jitterMs !== undefined) {
      basePatch.jitterMs = dto.jitterMs;
    }

    let updatedBase = base;
    if (Object.keys(keyPatch).length > 0) {
      if (!userId?.trim()) {
        throw new BadRequestException('缺少用户身份，无法保存个人 Key');
      }
      const userRow = await this.ensureUserRow(userId.trim());
      const rows = await this.db
        .update(s2sConfig)
        .set({ ...keyPatch, updatedAt: new Date(), updatedBy: userId.trim() })
        .where(eq(s2sConfig.id, userRow.id))
        .returning();
      if (rows.length === 0) {
        throw new Error('个人 Key 更新未生效');
      }
      override = rows[0];
    }

    if (Object.keys(basePatch).length > 0) {
      basePatch.updatedAt = new Date();
      if (userId) {
        basePatch.updatedBy = userId;
      }
      const rows = await this.db
        .update(s2sConfig)
        .set(basePatch)
        .where(eq(s2sConfig.id, base.id))
        .returning();
      if (rows.length === 0) {
        throw new Error('配置更新未生效');
      }
      updatedBase = rows[0];
    }

    return this.toView(this.mergeRow(updatedBase, override), {
      vidu: Boolean(override?.viduApiKey),
      qwen: Boolean(override?.qwenApiKey),
      llm: Boolean(override?.llmApiKey),
      minimax: Boolean(override?.minimaxApiKey),
    });
  }
}
