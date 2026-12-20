import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';

import type {
  QwenToolDefinition,
  S2SLlmChatRequest,
  S2SLlmChatResponse,
  S2SLlmMessage,
  S2SLlmToolCall,
  S2STestResult,
  S2STtsSynthesizeRequest,
  S2STtsSynthesizeResponse,
} from '@shared/api.interface';

import type { S2SConfigRow } from './s2s-config.service';

const LLM_TIMEOUT_MS = 60_000;
const TTS_TIMEOUT_MS = 60_000;
const TTS_SAMPLE_RATE = 24000;
const TTS_TEST_VOICE = 'male-qn-qingse';
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant', 'tool']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/u, '');
}

function readUpstreamError(payload: unknown, fallback: string): string {
  if (isRecord(payload)) {
    const error = isRecord(payload.error) ? payload.error : payload;
    const message = readString(error, 'message');
    const code = readString(error, 'code');
    const base = isRecord(payload.base_resp) ? payload.base_resp : null;
    const baseMessage = base ? readString(base, 'status_msg') : '';
    const detail = message || baseMessage || fallback;
    return code ? `${code} ${detail}` : detail;
  }
  return fallback;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { raw: text.slice(0, 500) };
  }
}

function extractContent(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (!Array.isArray(value)) {
    return '';
  }
  return value
    .map((part) => {
      if (typeof part === 'string') {
        return part;
      }
      if (isRecord(part) && typeof part.text === 'string') {
        return part.text;
      }
      return '';
    })
    .join('');
}

function normalizeToolCalls(value: unknown): S2SLlmToolCall[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const calls: S2SLlmToolCall[] = [];
  value.forEach((entry, index) => {
    if (!isRecord(entry)) {
      return;
    }
    const fn = isRecord(entry.function) ? entry.function : entry;
    const name = readString(fn, 'name');
    if (!name) {
      return;
    }
    const rawArgs = fn.arguments;
    const args =
      typeof rawArgs === 'string'
        ? rawArgs
        : rawArgs === undefined
          ? ''
          : JSON.stringify(rawArgs);
    calls.push({
      id: readString(entry, 'id') || `call_${index + 1}`,
      type: 'function',
      function: { name, arguments: args },
    });
  });
  return calls;
}

function normalizeTools(tools: QwenToolDefinition[] | undefined): QwenToolDefinition[] {
  if (!Array.isArray(tools)) {
    return [];
  }
  const result: QwenToolDefinition[] = [];
  for (const tool of tools) {
    if (!isRecord(tool) || tool.type !== 'function' || !isRecord(tool.function)) {
      continue;
    }
    const name = readString(tool.function, 'name');
    if (!name) {
      continue;
    }
    result.push({
      type: 'function',
      function: {
        name,
        description:
          typeof tool.function.description === 'string'
            ? tool.function.description
            : '',
        parameters: isRecord(tool.function.parameters)
          ? tool.function.parameters
          : { type: 'object', properties: {} },
      },
    });
  }
  return result;
}

function normalizeMessages(messages: S2SLlmMessage[]): Record<string, unknown>[] {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new BadRequestException('消息列表不能为空');
  }
  const normalized: Record<string, unknown>[] = [];
  for (const message of messages.slice(-100)) {
    if (!isRecord(message)) {
      throw new BadRequestException('消息格式无效');
    }
    const role = readString(message, 'role');
    if (!ALLOWED_ROLES.has(role)) {
      throw new BadRequestException('消息角色无效');
    }
    const item: Record<string, unknown> = { role };
    if (typeof message.content === 'string') {
      item.content = message.content.slice(0, 20000);
    }
    if (role === 'assistant' && Array.isArray(message.tool_calls)) {
      const calls = normalizeToolCalls(message.tool_calls);
      if (calls.length > 0) {
        item.tool_calls = calls;
      }
    }
    if (role === 'tool') {
      const callId = readString(message, 'tool_call_id');
      if (!callId) {
        throw new BadRequestException('工具消息缺少 tool_call_id');
      }
      item.tool_call_id = callId;
    }
    normalized.push(item);
  }
  return normalized;
}

@Injectable()
export class LlmTtsService {
  private readonly logger = new Logger(LlmTtsService.name);

  hasLlmCredentials(row: S2SConfigRow): boolean {
    return Boolean(
      row.llmApiKey?.trim() && row.llmBaseUrl?.trim() && row.llmModel?.trim(),
    );
  }

  hasTtsCredentials(row: S2SConfigRow): boolean {
    return Boolean(
      row.minimaxApiKey?.trim() &&
        row.minimaxBaseUrl?.trim() &&
        row.minimaxTtsModel?.trim(),
    );
  }

  async chat(
    row: S2SConfigRow,
    dto: S2SLlmChatRequest,
  ): Promise<S2SLlmChatResponse> {
    const key = row.llmApiKey?.trim();
    if (!key) {
      throw new BadRequestException('未配置 LLM API Key，请先在全局配置填写');
    }
    const baseUrl = normalizeBaseUrl(row.llmBaseUrl);
    const model = row.llmModel.trim();
    if (!baseUrl || !model) {
      throw new BadRequestException('LLM 地址或模型未配置');
    }
    const messages = normalizeMessages(dto.messages);
    const tools = normalizeTools(dto.tools);
    const body: Record<string, unknown> = {
      model,
      messages,
      stream: false,
      reasoning_effort: 'none',
      temperature:
        typeof dto.temperature === 'number' && Number.isFinite(dto.temperature)
          ? Math.min(2, Math.max(0, dto.temperature))
          : 0.7,
    };
    if (tools.length > 0) {
      body.tools = tools;
      body.tool_choice = dto.toolChoice ?? 'auto';
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('LLM 请求失败', message);
      throw new BadGatewayException(`LLM 服务不可达：${message.slice(0, 200)}`);
    }

    const payload = await readJson(response);
    if (!response.ok) {
      const detail = readUpstreamError(
        payload,
        JSON.stringify(payload).slice(0, 400),
      );
      this.logger.warn(`LLM -> ${response.status} ${detail}`);
      throw new BadGatewayException(`LLM 返回 ${response.status}：${detail}`);
    }
    if (!isRecord(payload)) {
      throw new BadGatewayException('LLM 返回格式异常');
    }
    const upstreamError = isRecord(payload.error) ? payload.error : null;
    if (upstreamError) {
      const detail = readUpstreamError(payload, 'LLM 返回错误');
      throw new BadGatewayException(detail);
    }
    const choices = Array.isArray(payload.choices) ? payload.choices : [];
    const choice = isRecord(choices[0]) ? choices[0] : {};
    const message = isRecord(choice.message) ? choice.message : {};
    const content = extractContent(message.content);
    const toolCalls = normalizeToolCalls(message.tool_calls);
    const usage = isRecord(payload.usage) ? payload.usage : {};
    const completionDetails = isRecord(usage.completion_tokens_details)
      ? usage.completion_tokens_details
      : {};
    const reasoningRaw =
      completionDetails.reasoning_tokens ?? usage.reasoning_tokens;
    const reasoningTokens =
      typeof reasoningRaw === 'number' && Number.isFinite(reasoningRaw)
        ? reasoningRaw
        : undefined;
    return {
      message: { role: 'assistant', content, toolCalls },
      finishReason: readString(choice, 'finish_reason') || 'stop',
      ...(reasoningTokens !== undefined ? { reasoningTokens } : {}),
    };
  }

  async synthesize(
    row: S2SConfigRow,
    dto: S2STtsSynthesizeRequest,
  ): Promise<S2STtsSynthesizeResponse> {
    const key = row.minimaxApiKey?.trim();
    if (!key) {
      throw new BadRequestException(
        '未配置 MiniMax TTS API Key，请先在全局配置填写',
      );
    }
    const baseUrl = normalizeBaseUrl(row.minimaxBaseUrl);
    const model = row.minimaxTtsModel.trim();
    if (!baseUrl || !model) {
      throw new BadRequestException('MiniMax TTS 地址或模型未配置');
    }
    const text = dto.text.trim();
    const voiceId = dto.voiceId.trim();
    if (!text) {
      throw new BadRequestException('待合成文本不能为空');
    }
    if (!voiceId) {
      throw new BadRequestException('MiniMax TTS 音色 ID 不能为空');
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/t2a_v2`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          text,
          stream: false,
          voice_setting: {
            voice_id: voiceId,
            speed: 1,
            vol: 1,
            pitch: 0,
          },
          audio_setting: {
            sample_rate: TTS_SAMPLE_RATE,
            bitrate: 128000,
            format: 'pcm',
            channel: 1,
          },
          output_format: 'hex',
        }),
        signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('MiniMax TTS 请求失败', message);
      throw new BadGatewayException(
        `MiniMax TTS 服务不可达：${message.slice(0, 200)}`,
      );
    }

    const payload = await readJson(response);
    if (!response.ok) {
      const detail = readUpstreamError(
        payload,
        JSON.stringify(payload).slice(0, 400),
      );
      this.logger.warn(`MiniMax TTS -> ${response.status} ${detail}`);
      throw new BadGatewayException(
        `MiniMax TTS 返回 ${response.status}：${detail}`,
      );
    }
    if (!isRecord(payload)) {
      throw new BadGatewayException('MiniMax TTS 返回格式异常');
    }
    const baseResp = isRecord(payload.base_resp) ? payload.base_resp : null;
    const statusCode =
      baseResp && typeof baseResp.status_code === 'number'
        ? baseResp.status_code
        : 0;
    if (statusCode !== 0) {
      const detail = readUpstreamError(payload, `状态码 ${statusCode}`);
      throw new BadGatewayException(`MiniMax TTS 合成失败：${detail}`);
    }
    const data = isRecord(payload.data) ? payload.data : null;
    const audioHex = data ? readString(data, 'audio') : '';
    if (!audioHex) {
      throw new BadGatewayException('MiniMax TTS 未返回音频数据');
    }
    if (!/^[0-9a-f]+$/iu.test(audioHex) || audioHex.length % 2 !== 0) {
      throw new BadGatewayException('MiniMax TTS 返回的音频编码无效');
    }
    const audio = Buffer.from(audioHex, 'hex');
    if (audio.length === 0) {
      throw new BadGatewayException('MiniMax TTS 返回的音频为空');
    }
    const extra = isRecord(payload.extra_info) ? payload.extra_info : {};
    const durationMs =
      typeof extra.audio_length === 'number' && Number.isFinite(extra.audio_length)
        ? Math.max(0, Math.round(extra.audio_length))
        : Math.round((audio.length / 2 / TTS_SAMPLE_RATE) * 1000);
    return {
      audioBase64: audio.toString('base64'),
      sampleRate: TTS_SAMPLE_RATE,
      format: 'pcm',
      durationMs,
    };
  }

  async testConnection(
    row: S2SConfigRow,
    target: 'llm' | 'tts',
  ): Promise<S2STestResult> {
    const startedAt = Date.now();
    if (target === 'llm') {
      if (!row.llmApiKey?.trim()) {
        return {
          ok: false,
          message: 'LLM API Key 未配置',
          detail: '',
          latencyMs: 0,
        };
      }
      try {
        await this.chat(row, {
          messages: [{ role: 'user', content: '只回复 OK' }],
          temperature: 0,
        });
        return {
          ok: true,
          message: 'LLM 凭证可用',
          detail: `${normalizeBaseUrl(row.llmBaseUrl)} · ${row.llmModel}`,
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          ok: false,
          message: 'LLM 凭证不可用',
          detail: message.slice(0, 300),
          latencyMs: Date.now() - startedAt,
        };
      }
    }

    if (!row.minimaxApiKey?.trim()) {
      return {
        ok: false,
        message: 'MiniMax TTS API Key 未配置',
        detail: '',
        latencyMs: 0,
      };
    }
    try {
      const result = await this.synthesize(row, {
        text: '你好',
        voiceId: TTS_TEST_VOICE,
      });
      return {
        ok: true,
        message: 'MiniMax TTS 凭证可用',
        detail: `${normalizeBaseUrl(row.minimaxBaseUrl)} · ${row.minimaxTtsModel} · ${result.durationMs}ms PCM`,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ok: false,
        message: 'MiniMax TTS 凭证不可用',
        detail: message.slice(0, 300),
        latencyMs: Date.now() - startedAt,
      };
    }
  }
}
