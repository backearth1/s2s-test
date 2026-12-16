import { BadGatewayException, BadRequestException, Injectable, Logger } from '@nestjs/common';

import type {
  QwenRealtimeConfig,
  QwenToolDefinition,
  S2STestResult,
} from '@shared/api.interface';

import type { S2SConfigRow } from './s2s-config.service';

const DEFAULT_PERSONA =
  '你是「小夏」，一位亲切、反应快的数字人伙伴，正在和对方视频通话。你坐在明亮的客厅里，身后是落地窗和纱帘。说话自然口语化、有情绪，每次 1 至 2 句、不超过 40 字，最多问一个问题。不跳出角色，不提 AI、模型或设定。';

const FORMAT_RULE =
  '【输出格式铁律（最高优先级）】你的每一句话都会直接变成语音说给对方听，回复必须是纯口语：严禁出现括号、星号、表情符号。不要在文字或语音里描述动作或表情；需要动作时唯一方式是调用 perform_action，这条禁令不适用于工具调用，不要因为这条规则跳过工具调用。特别禁止用「我慢慢……给你看」这类口播动作代替工具调用。';

const ACTION_SPEECH_BAN =
  '【动作口播禁令（最高优先级，覆盖人设）】任何情况下都不要在语音或字幕里说出、描述、暗示身体动作或表情，包括“我慢慢……给你看”“我凑近你”“我挥挥手”等。需要动作时只能先调用 perform_action；口语只回应内容和情绪，不复述动作。用户要求动作时，必须先调用 perform_action，再说话，禁止用口播代替。';

const actionRule = (maxPerReply: number): string =>
  `【动作】你在镜头前有真实的半身形象。每次回复都要评估是否配合一个可见的上半身动作；只要回复内容适合问候、告别、感谢、强调、邀请、思考、惊喜、安慰、指向、比心、挥手、点头、歪头、摊手、鼓掌、竖大拇指等，就必须调用 perform_action，参数是一句 10 至 40 字的具体动作描述，语言必须和这轮回复一致（中文回复用中文，英文回复用英文）。不要只在用户明确要求动作时才调用，也不要使用与回复无关的随机动作。每轮最多 ${maxPerReply} 次；动作只能通过 perform_action 下发，严禁在文字或语音里用括号、星号描述动作。用户明确提出“脱衣服”“靠近”“亲我”“抱一下”“挥手”等动作请求时，禁止先口头答应或描述，本轮必须先调用 perform_action，再生成口语回复；只说话不调用会被系统拦截。`;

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

  buildRealtimeConfig(
    row: S2SConfigRow,
    overrides: { voice?: string; persona?: string } = {},
  ): QwenRealtimeConfig {
    const persona = (overrides.persona ?? row.persona ?? '').trim() || DEFAULT_PERSONA;
    const maxPerReply = row.actionMaxPerReply;
    const tools: QwenToolDefinition[] = [];
    const sections: string[] = [FORMAT_RULE];

    if (row.actionEnabled && maxPerReply > 0) {
      sections.push(actionRule(maxPerReply));
      tools.push({
        type: 'function',
        function: {
          name: 'perform_action',
          description:
              '让数字人做出与当前回复语义一致的上半身动作或表情。每次回复都评估；回复适合问候、强调、邀请、思考、惊喜、安慰、指向、比心、挥手、点头、歪头、摊手、鼓掌等动作时必须调用。参数使用与回复相同的语言。禁止用语音描述替代调用；用户要求动作时必须先调用。',
          parameters: {
            type: 'object',
            properties: {
              description: {
                type: 'string',
                description:
                  '一句具体的动作描述，10 至 40 字，语言与当前回复一致；明确身体部位和动作，并与这句话的意思对应，如「朝镜头挥挥手」。',
              },
            },
            required: ['description'],
          },
        },
      });
    }

    sections.push(persona);
    sections.push(ACTION_SPEECH_BAN);

    return {
      model: row.qwenModel,
      voice: (overrides.voice ?? row.qwenVoice ?? '').trim() || 'Tina',
      instructions: sections.join('\n\n'),
      tools,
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
