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
  '【输出格式铁律（最高优先级）】你的每一句话都会直接变成语音说给对方听，回复必须是纯口语：严禁出现括号、星号、表情符号，也不要描述动作或表情。';

const actionRule = (maxPerReply: number): string =>
  `【动作】你在镜头前有真实的半身形象，说话时可以配合内容做手势、点头、歪头等上半身动作。想做动作时调用 perform_action，参数是一句具体的动作描述（10 至 40 字）；每轮最多 ${maxPerReply} 次，大约每 25 字一次，不要每句都做。用户要求你做动作时顺从配合；调用工具不影响你继续说话。`;

function normalizeWorkspace(value: string): string {
  return value
    .replace(/^https?:\/\//i, '')
    .replace(/\.(cn-beijing|ap-southeast-1)\.maas\.aliyuncs\.com.*$/i, '')
    .replace(/\/.*$/, '')
    .trim();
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
    const sections: string[] = [FORMAT_RULE, persona];

    if (row.actionEnabled && maxPerReply > 0) {
      sections.push(actionRule(maxPerReply));
      tools.push({
        type: 'function',
        function: {
          name: 'perform_action',
          description:
            '做肢体动作或表情。说话时想配合手势、动作或表情就调用，参数是一句具体的动作描述。调用后不用等结果，继续说话。',
          parameters: {
            type: 'object',
            properties: {
              description: {
                type: 'string',
                description:
                  '一句具体的动作描述，10 至 40 字，明确身体部位和具体动作，如「朝镜头挥挥手」。',
              },
            },
            required: ['description'],
          },
        },
      });
    }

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
      temperature: Number(row.qwenTemperature ?? 0.4),
    };
  }

  private endpointHost(row: S2SConfigRow): string {
    const raw = row.qwenWorkspace?.trim();
    if (!raw) {
      throw new BadRequestException('未配置 Qwen 业务空间 ID，请先在配置页填写');
    }
    return `${normalizeWorkspace(raw)}.${row.qwenRegion}.maas.aliyuncs.com`;
  }

  async exchangeSdp(row: S2SConfigRow, offerSdp: string): Promise<string> {
    const key = row.qwenApiKey?.trim();
    if (!key) {
      throw new BadRequestException('未配置 Qwen API Key，请先在配置页填写');
    }
    if (!offerSdp.includes('v=0')) {
      throw new BadRequestException('Offer 不是有效的 SDP');
    }
    const host = this.endpointHost(row);
    const model = row.qwenModel;
    const url = `https://${host}/api/v1/webrtc/realtime?model=${encodeURIComponent(model)}`;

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
    const workspace = row.qwenWorkspace?.trim();
    if (!key || !workspace) {
      return {
        ok: false,
        message: 'Qwen 凭证未填完整',
        detail: '需要 API Key 与业务空间 ID',
        latencyMs: 0,
      };
    }

    let authStatus = 0;
    let authOk = false;
    try {
      const response = await fetch('https://dashscope.aliyuncs.com/compatible-mode/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(12000),
      });
      authStatus = response.status;
      authOk = response.ok;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        message: 'DashScope 不可达',
        detail: message.slice(0, 240),
        latencyMs: Date.now() - startedAt,
      };
    }

    const host = `${normalizeWorkspace(workspace)}.${row.qwenRegion}.maas.aliyuncs.com`;
    let reachable = false;
    try {
      await fetch(`https://${host}/`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(10000),
      });
      reachable = true;
    } catch {
      reachable = false;
    }

    if (!authOk) {
      return {
        ok: false,
        message: 'DashScope API Key 校验未通过',
        detail: `HTTP ${authStatus}；该 Key 可能只对业务空间端点生效，请直接开始会话验证`,
        latencyMs: Date.now() - startedAt,
      };
    }
    return {
      ok: reachable,
      message: reachable ? 'Qwen 凭证可用' : '业务空间端点不可达',
      detail: `${host} · ${row.qwenModel}`,
      latencyMs: Date.now() - startedAt,
    };
  }
}
