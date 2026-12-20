import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { FileService } from '@lark-apaas/fullstack-nestjs-core';

import {
  QWEN_SYSTEM_VOICES,
  S2S_DEFAULT_INTENT_ACTION_DESCRIPTION,
  S2S_REFERENCE_KIND_LABELS,
  type CloneS2SVoiceRequest,
  type CloneS2SVoiceResponse,
  type QwenRealtimeConfig,
  type QwenToolDefinition,
  type S2SActionLibraryRuleConfig,
  type S2SOfflineVideoConfig,
  type S2SReferenceImageRuleConfig,
  type S2STestResult,
  type S2SVoice,
  type S2SVoiceListResponse,
} from '@shared/api.interface';

import type { S2SConfigRow } from './s2s-config.service';

const FORMAT_RULE_BASE =
  '【输出格式铁律（最高优先级）】你的每一句话都会直接变成语音说给对方听，回复必须是纯口语：严禁出现括号、星号、表情符号、尖括号、XML/HTML 标签、函数名或 JSON 参数。严禁在文字或语音里输出 <invoke>、<tool_call>、perform_action、play_offline_video、trigger_reference_image 或任何工具调用语法；工具调用只能通过接口的 function calling 通道完成，绝对不能把调用内容读出来。不要在文字或语音里描述动作或表情。特别禁止用「我慢慢……给你看」这类口播动作代替工具调用。';

const FORMAT_RULE_ACTION =
  '每轮回复必须通过接口的 function calling 通道调用一次 perform_action（mode=intent 或 mode=library），不能把调用写成文字或语音，不能用 <invoke> 或 JSON 模拟工具调用；这条禁令不适用于工具调用，不要因为这条规则跳过工具调用。';

const ACTION_SPEECH_BAN =
  '【动作口播禁令（最高优先级，覆盖人设）】任何情况下都不要在语音或字幕里说出、描述、暗示身体动作或表情，包括“我慢慢……给你看”“我凑近你”“我挥挥手”等；也绝对不要朗读工具名、参数 JSON、<invoke> 或 <tool_call> 标签。每轮必须通过真实 function calling 通道调用一次 perform_action；口语只回应内容和情绪，不复述动作。用户要求动作时，必须先调用 perform_action，再说话，禁止用口播代替。';

const actionRule = (
  description: string,
  libraryRules: S2SActionLibraryRuleConfig[],
): string => {
  const common = `【动作 FC】${description}
每轮用户对话必须且只能通过接口的 function calling 通道调用 1 次 perform_action；动作只能通过该工具调用下发，禁止在文字或语音里输出工具调用语法、<invoke>、<tool_call>、JSON 参数、括号或星号。用户明确提出动作请求时，必须先实际调用 perform_action，再生成口语回复；只说话不调用会被系统拦截。
- mode="intent"：普通回复使用，description 填一句 10 至 40 字的具体动作描述，语言必须和这轮回复一致；
- mode="library"：命中动作库触发条件时使用，rule_index 填对应规则编号，系统会从对应动作库随机选择 1 条动作下发。`;
  if (libraryRules.length === 0) {
    return `${common}\n当前未配置动作库规则，只能使用 mode="intent"。`;
  }
  const summaries = libraryRules
    .map(
      (rule, index) =>
        `${index + 1}. ${rule.triggerCondition}（动作库：${rule.libraryName}，${rule.actions.length} 条动作）`,
    )
    .join('\n');
  return `${common}\n【动作库触发规则】\n${summaries}\n当用户问题满足任意一条动作库触发条件时，必须使用 mode="library" 并设置 rule_index；每次只选最匹配的一条。`;
};

const offlineVideoRule = (videos: S2SOfflineVideoConfig[]): string => {
  const rules = videos
    .map((video, index) => `${index + 1}. ${video.triggerCondition}`)
    .join('\n');
  return `【离线视频】你配置了以下离线视频触发规则：
${rules}
当用户的问题满足任意一条触发条件时，必须调用 play_offline_video，并把 video_index 设为对应规则编号（从 1 开始）；每次只播放一个最匹配的视频。调用后系统会把直播画面切换为该离线视频播放；本工具与动作 FC、参考图互不互斥，可在同一轮同时下发。工具返回后，用一句简短口语回应用户即可。`;
};

const referenceImageRule = (rules: S2SReferenceImageRuleConfig[]): string => {
  const summaries = rules
    .map(
      (rule, index) =>
        `${index + 1}. ${rule.triggerCondition}（${S2S_REFERENCE_KIND_LABELS[rule.kind]}参考图，${rule.images.length} 张可选）`,
    )
    .join('\n');
  return `【参考图触发】你配置了以下参考图触发规则：
${summaries}
当用户的问题满足任意一条触发条件时，必须调用 trigger_reference_image，并把 rule_index 设为对应规则编号（从 1 开始）；每次只选择一个最匹配的规则。调用后系统会从该规则对应分类的候选参考图中随机选择一张并切换数字人参考图；本工具与动作 FC、离线视频互不互斥，可在同一轮同时下发。工具返回后，用一句简短口语回应用户即可。`;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === 'string' ? value.trim() : '';
}

function clonedVoiceLabel(id: string): string {
  const match = /^qwen-omni-vc-(.+)-voice-\d+/u.exec(id);
  return match?.[1] ?? id;
}

function friendlyVoiceError(message: string): string {
  if (
    message.includes('Model.AccessDenied') ||
    message.includes('Model access denied')
  ) {
    return '当前 Qwen Key 未开通音色复刻模型（qwen-voice-enrollment），请在 QwenCloud 控制台开通后重试';
  }
  return message.slice(0, 240);
}

function normalizeWorkspace(value: string): string {
  return value
    .replace(/^https?:\/\//i, '')
    .replace(/\.(cn-beijing|ap-southeast-1)\.maas\.aliyuncs\.com.*$/i, '')
    .replace(/\/.*$/, '')
    .trim();
}

interface QwenEndpoint {
  host: string;
  label: string;
  url: string;
}

@Injectable()
export class QwenService {
  private readonly logger = new Logger(QwenService.name);

  constructor(private readonly fileService: FileService) {}

  buildAgentConfig(overrides: {
    persona?: string;
    intentActionEnabled?: boolean;
    intentActionDescription?: string;
    offlineVideos?: S2SOfflineVideoConfig[];
    actionLibraryRules?: S2SActionLibraryRuleConfig[];
    referenceImageRules?: S2SReferenceImageRuleConfig[];
  } = {}): { instructions: string; tools: QwenToolDefinition[] } {
    const persona = (overrides.persona ?? '').trim();
    const intentActionDescription =
      (overrides.intentActionDescription ?? '').trim() ||
      S2S_DEFAULT_INTENT_ACTION_DESCRIPTION;
    const offlineVideos = overrides.offlineVideos ?? [];
    const actionLibraryRules = overrides.actionLibraryRules ?? [];
    const referenceImageRules = overrides.referenceImageRules ?? [];
    const tools: QwenToolDefinition[] = [];
    const sections: string[] = [`${FORMAT_RULE_BASE}${FORMAT_RULE_ACTION}`];

    const actionProperties: Record<string, unknown> = {
      mode: {
        type: 'string',
        enum: actionLibraryRules.length > 0 ? ['intent', 'library'] : ['intent'],
        description:
          actionLibraryRules.length > 0
            ? '动作模式：普通回复用 intent；命中动作库触发条件用 library'
            : '动作模式：固定 intent',
      },
      description: {
        type: 'string',
        description:
          'mode=intent 时必填：一句具体的动作描述，10 至 40 字，语言与当前回复一致；明确身体部位和动作，并与这句话的意思对应，如「朝镜头挥挥手」。',
      },
    };
    if (actionLibraryRules.length > 0) {
      actionProperties.rule_index = {
        type: 'integer',
        description:
          'mode=library 时必填：命中的动作库触发规则编号（从 1 开始），对应动作规则中列出的规则序号。',
        minimum: 1,
        maximum: actionLibraryRules.length,
      };
    }
    tools.push({
      type: 'function',
      function: {
        name: 'perform_action',
        description: intentActionDescription,
        parameters: {
          type: 'object',
          properties: actionProperties,
          required:
            actionLibraryRules.length > 0
              ? ['mode']
              : ['mode', 'description'],
        },
      },
    });
    sections.push(actionRule(intentActionDescription, actionLibraryRules));

    if (offlineVideos.length > 0) {
      sections.push(offlineVideoRule(offlineVideos));
      const ruleSummary = offlineVideos
        .map((video, index) => `${index + 1}. ${video.triggerCondition}`)
        .join('；');
      tools.push({
        type: 'function',
        function: {
          name: 'play_offline_video',
          description:
            `当用户的问题满足以下任一触发条件时调用，立即将数字人直播画面切换为对应离线视频播放：${ruleSummary}。本工具与动作 FC、参考图互不互斥，可在同一轮同时下发。`,
          parameters: {
            type: 'object',
            properties: {
              video_index: {
                type: 'integer',
                description:
                  '命中的触发规则编号（从 1 开始），对应工具描述中列出的规则序号。',
                minimum: 1,
                maximum: offlineVideos.length,
              },
            },
            required: ['video_index'],
          },
        },
      });
    }

    if (referenceImageRules.length > 0) {
      sections.push(referenceImageRule(referenceImageRules));
      const ruleSummary = referenceImageRules
        .map(
          (rule, index) =>
            `${index + 1}. ${rule.triggerCondition}（${S2S_REFERENCE_KIND_LABELS[rule.kind]}）`,
        )
        .join('；');
      tools.push({
        type: 'function',
        function: {
          name: 'trigger_reference_image',
          description:
            `当用户的问题满足以下任一触发条件时调用，将数字人的参考图切换为对应预设图片（有多张候选时随机选一张）：${ruleSummary}。本工具与动作 FC、离线视频互不互斥，可在同一轮同时下发。`,
          parameters: {
            type: 'object',
            properties: {
              rule_index: {
                type: 'integer',
                description:
                  '命中的触发规则编号（从 1 开始），对应工具描述中列出的规则序号。',
                minimum: 1,
                maximum: referenceImageRules.length,
              },
            },
            required: ['rule_index'],
          },
        },
      });
    }

    if (persona) {
      sections.push(persona);
    }
    sections.push(ACTION_SPEECH_BAN);
    return { instructions: sections.join('\n\n'), tools };
  }

  buildRealtimeConfig(
    row: S2SConfigRow,
    overrides: {
      voice?: string;
      persona?: string;
      intentActionEnabled?: boolean;
      intentActionDescription?: string;
      offlineVideos?: S2SOfflineVideoConfig[];
      actionLibraryRules?: S2SActionLibraryRuleConfig[];
      referenceImageRules?: S2SReferenceImageRuleConfig[];
    } = {},
  ): QwenRealtimeConfig {
    const agent = this.buildAgentConfig(overrides);
    const supportsVideoCompaction = row.qwenModel.startsWith('qwen3.8');
    return {
      model: row.qwenModel,
      voice: (overrides.voice ?? row.qwenVoice ?? '').trim() || 'Tina',
      instructions: agent.instructions,
      tools: agent.tools,
      ...(supportsVideoCompaction
        ? { video: { input: { representationCompact: 'normal' } } }
        : {}),
      turnDetection: {
        type: 'server_vad',
        threshold: 0.5,
        silenceDurationMs: 800,
      },
      inputAudioTranscription: {
        model: 'qwen3-asr-flash-realtime',
      },
      temperature: Number(row.qwenTemperature ?? 0.2),
    };
  }

  hasCredentials(row: S2SConfigRow): boolean {
    if (!row.qwenApiKey?.trim()) {
      return false;
    }
    return row.qwenSite === 'qwencloud' || Boolean(row.qwenWorkspace?.trim());
  }

  private resolveEndpoint(row: S2SConfigRow): QwenEndpoint {
    const region = row.qwenRegion;
    let host: string;
    let label: string;
    if (row.qwenSite === 'aliyun') {
      const raw = row.qwenWorkspace?.trim();
      if (!raw) {
        throw new BadRequestException(
          '阿里云百炼需要业务空间 ID；没有业务空间请选择 QwenCloud 国际站',
        );
      }
      host = `${normalizeWorkspace(raw)}.${region}.maas.aliyuncs.com`;
      label = '阿里云百炼';
    } else {
      host = `${region}.maas.qwencloudapi.com`;
      label = 'QwenCloud 国际站';
    }
    return {
      host,
      label,
      url: `https://${host}/api/v1/webrtc/realtime?model=${encodeURIComponent(row.qwenModel)}`,
    };
  }

  private async requestVoiceEnrollment(
    row: S2SConfigRow,
    body: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const key = row.qwenApiKey?.trim();
    if (!key) {
      throw new BadRequestException('未配置 Qwen API Key，请先在配置页填写');
    }
    const endpoint = this.resolveEndpoint(row);
    const url = `https://${endpoint.host}/api/v1/services/audio/tts/customization`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('Qwen 音色服务请求失败', message);
      throw new BadGatewayException(`Qwen 音色服务不可达：${message.slice(0, 200)}`);
    }
    const text = await response.text();
    let payload: unknown;
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = { raw: text.slice(0, 400) };
    }
    if (!response.ok) {
      const detail = JSON.stringify(payload).slice(0, 400);
      this.logger.warn(`Qwen 音色服务 -> ${response.status} ${detail}`);
      throw new BadGatewayException(
        `Qwen 音色服务返回 ${response.status}：${detail}`,
      );
    }
    if (!isRecord(payload)) {
      throw new BadGatewayException('Qwen 音色服务返回格式异常');
    }
    return payload;
  }

  async listVoices(row: S2SConfigRow): Promise<S2SVoiceListResponse> {
    const systemVoices: S2SVoice[] = QWEN_SYSTEM_VOICES.map((voice) => ({
      ...voice,
      source: 'system',
      targetModel: row.qwenModel,
    }));
    if (!row.qwenApiKey?.trim()) {
      return {
        items: systemVoices,
        clonedError: '未配置 Qwen API Key，暂时只能使用系统音色',
      };
    }
    try {
      const payload = await this.requestVoiceEnrollment(row, {
        model: 'qwen-voice-enrollment',
        input: { action: 'list', page_size: 100, page_index: 0 },
      });
      const output = isRecord(payload.output) ? payload.output : {};
      const list = Array.isArray(output.voice_list) ? output.voice_list : [];
      const cloned: S2SVoice[] = [];
      for (const entry of list) {
        if (!isRecord(entry)) {
          continue;
        }
        const id = readString(entry, 'voice') || readString(entry, 'voice_id');
        if (!id) {
          continue;
        }
        const targetModel = readString(entry, 'target_model');
        if (targetModel && targetModel !== row.qwenModel) {
          continue;
        }
        cloned.push({
          id,
          label: clonedVoiceLabel(id),
          source: 'cloned',
          gender: '',
          style: '复刻音色',
          targetModel: targetModel || row.qwenModel,
          createdAt: readString(entry, 'gmt_create'),
        });
      }
      return { items: [...systemVoices, ...cloned], clonedError: '' };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`读取 Qwen 复刻音色失败：${message}`);
      return {
        items: systemVoices,
        clonedError: friendlyVoiceError(message),
      };
    }
  }

  private async resolveCloneAudio(
    dto: CloneS2SVoiceRequest,
  ): Promise<string> {
    const bucketId = dto.bucketId?.trim() ?? '';
    const filePath = dto.filePath?.trim() ?? '';
    if (bucketId && filePath) {
      try {
        return await this.fileService
          .from(bucketId)
          .createSignedUrl(filePath, 3600);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn('参考音频签名失败', message);
        throw new BadGatewayException('参考音频读取失败，请重新上传');
      }
    }
    const audioUrl = dto.audioUrl?.trim() ?? '';
    if (
      audioUrl.startsWith('http://') ||
      audioUrl.startsWith('https://') ||
      audioUrl.startsWith('data:audio/')
    ) {
      return audioUrl;
    }
    throw new BadRequestException('请上传参考音频，或提供可访问的音频 URL');
  }

  async cloneVoice(
    row: S2SConfigRow,
    dto: CloneS2SVoiceRequest,
  ): Promise<CloneS2SVoiceResponse> {
    const preferredName = dto.preferredName.trim();
    if (!preferredName) {
      throw new BadRequestException('请填写音色标识');
    }
    const audio = await this.resolveCloneAudio(dto);
    const parameters = row.qwenModel.includes('qwen3.8')
      ? { voice_clone_mode: 'normal' }
      : {};
    let payload: Record<string, unknown>;
    try {
      payload = await this.requestVoiceEnrollment(row, {
        model: 'qwen-voice-enrollment',
        parameters,
        input: {
          action: 'create',
          target_model: row.qwenModel,
          preferred_name: preferredName,
          audio: { data: audio },
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new BadGatewayException(friendlyVoiceError(message));
    }
    const output = isRecord(payload.output) ? payload.output : {};
    const id = readString(output, 'voice') || readString(output, 'voice_id');
    if (!id) {
      throw new BadGatewayException('Qwen 未返回复刻音色 ID');
    }
    return {
      voice: {
        id,
        label: preferredName,
        source: 'cloned',
        gender: '',
        style: '复刻音色',
        targetModel: readString(output, 'target_model') || row.qwenModel,
      },
    };
  }

  async exchangeSdp(row: S2SConfigRow, offerSdp: string): Promise<string> {
    const key = row.qwenApiKey?.trim();
    if (!key) {
      throw new BadRequestException('未配置 Qwen API Key，请先在配置页填写');
    }
    if (!offerSdp.includes('v=0')) {
      throw new BadRequestException('Offer 不是有效的 SDP');
    }
    const endpoint = this.resolveEndpoint(row);
    const url = endpoint.url;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/sdp',
        },
        body: offerSdp,
        signal: AbortSignal.timeout(45000),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('Qwen SDP 交换失败', message);
      throw new BadGatewayException(`Qwen SDP 交换失败：${message.slice(0, 200)}`);
    }

    const text = await response.text();
    if (!response.ok) {
      this.logger.warn(`Qwen SDP -> ${response.status} ${text.slice(0, 300)}`);
      throw new BadGatewayException(`Qwen SDP 交换失败 (${response.status})：${text.slice(0, 300)}`);
    }
    if (!text.includes('v=0')) {
      throw new BadGatewayException(`Qwen 返回的不是有效 SDP：${text.slice(0, 200)}`);
    }
    return text;
  }

  async testConnection(row: S2SConfigRow): Promise<S2STestResult> {
    const startedAt = Date.now();
    const key = row.qwenApiKey?.trim();
    if (!key) {
      return {
        ok: false,
        message: 'Qwen API Key 未配置',
        detail: '',
        latencyMs: 0,
      };
    }
    let endpoint: QwenEndpoint;
    try {
      endpoint = this.resolveEndpoint(row);
    } catch (error) {
      return {
        ok: false,
        message: 'Qwen 配置不完整',
        detail: error instanceof Error ? error.message : String(error),
        latencyMs: 0,
      };
    }

    try {
      const response = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/sdp',
        },
        body: 'v=0',
        signal: AbortSignal.timeout(20000),
      });
      const text = (await response.text()).slice(0, 300);
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          message: `API Key 未被${endpoint.label}接受`,
          detail: text,
          latencyMs: Date.now() - startedAt,
        };
      }
      if (response.status === 400 || response.ok) {
        return {
          ok: true,
          message: `${endpoint.label}凭证可用`,
          detail: `${endpoint.host} · ${row.qwenModel} · 鉴权通过（未建立媒体会话）${text ? ` · ${text}` : ''}`,
          latencyMs: Date.now() - startedAt,
        };
      }
      return {
        ok: false,
        message: `${endpoint.label}返回 HTTP ${response.status}`,
        detail: text,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        message: `${endpoint.label}不可达`,
        detail: message.slice(0, 240),
        latencyMs: Date.now() - startedAt,
      };
    }
  }
}
