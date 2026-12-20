import { logger } from '@lark-apaas/client-toolkit/logger';

import type {
  CreateS2SSessionResponse,
  S2SActionLibraryRuleConfig,
  S2SLlmChatResponse,
  S2SLlmConfig,
  S2SLlmMessage,
  S2SLlmToolCall,
  S2SOfflineVideoConfig,
  S2SReferenceImageRuleConfig,
  S2STtsConfig,
  S2STtsSynthesizeResponse,
} from '@shared/api.interface';

import { s2sApi } from '@client/src/api/s2s';
import { getApiErrorMessage } from '@client/src/lib/api-error';

import { extractSpokenAction } from './action-fallback';
import { ActionTagStream } from './action-stream';
import { joinArtc, type ArtcSession } from './artc';
import { PcmFeeder } from './audio-feeder';
import {
  buildReferenceOperation,
  referenceKindSummary,
  S2S_REFERENCE_KIND_LABELS,
} from './reference-images';
import {
  createInitialView,
  type S2SChatRole,
  type S2SLinkKey,
  type S2SLinkStatus,
  type S2SMetrics,
  type S2SReferenceImage,
  type S2SSessionView,
  type S2SStartInput,
} from './types';
import {
  formatViduDisconnect,
  ViduSignaling,
  type ViduDisconnectDiagnostics,
} from './vidu-signaling';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readString(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === 'string' ? value : '';
}

function resolveRuleIndex(raw: unknown, length: number): number {
  const parsed =
    typeof raw === 'number'
      ? Math.trunc(raw)
      : typeof raw === 'string' && raw.trim() !== ''
        ? Number(raw)
        : NaN;
  if (!Number.isFinite(parsed) && length === 1) {
    return 1;
  }
  return parsed;
}

function decodePcmBase64(audioBase64: string): Int16Array {
  const binary = atob(audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const pcm = new Int16Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let index = 0; index < sampleCount; index += 1) {
    pcm[index] = view.getInt16(index * 2, true);
  }
  return pcm;
}

const SENTENCE_END = /[。！？!?…~;；\n]/;
const IDLE_TIMEOUT_MS = 60_000;
const ACTION_QUEUE_TIMEOUT_MS = 8_000;
const MAX_TOOL_ROUNDS = 4;
const ACTION_TOOL_NAMES = new Set([
  'perform_action',
  'play_offline_video',
  'trigger_action_library',
  'trigger_reference_image',
]);

export class LlmTtsSessionEngine {
  private view: S2SSessionView = createInitialView();
  private sessionId = '';
  private avatarId = '';
  private offlineVideos: S2SOfflineVideoConfig[] = [];
  private actionLibraryRules: S2SActionLibraryRuleConfig[] = [];
  private referenceImageRules: S2SReferenceImageRuleConfig[] = [];
  private llm: S2SLlmConfig | null = null;
  private tts: S2STtsConfig | null = null;
  private live = false;
  private starting = false;
  private failing = false;

  private activeReferences: S2SReferenceImage[] = [];
  private referenceImageDataCache = new Map<string, string>();
  private referenceQueue: Promise<void> = Promise.resolve();

  private feeder: PcmFeeder | null = null;
  private vidu: ViduSignaling | null = null;
  private viduDisconnect: ViduDisconnectDiagnostics | null = null;
  private reconnectAttempts = 0;
  private reconnectResult: 'recovered' | 'failed' | '' = '';
  private artc: ArtcSession | null = null;
  private audioContext: AudioContext | null = null;
  private playbackSource: AudioBufferSourceNode | null = null;
  private speakingTimer: number | null = null;

  private tickTimer: number | null = null;
  private startedAt = 0;
  private lastActivityAt = 0;
  private actions = 0;
  private modelEvents = 0;

  private actsFired = 0;
  private actionEnabled = true;
  private actionMax = 2;
  private turnHasFunctionAction = false;
  private turnHasOfflineVideo = false;
  private turnHasLibraryAction = false;
  private turnHasReferenceImage = false;
  private turnActionTriggered = false;
  private turnActionToolName = '';

  private pendingActions: string[] = [];
  private actionTimer: number | null = null;
  private audioSeen = false;
  private outputBuffer = '';

  private turnToken = 0;
  private turnActive = false;
  private turnAbort: AbortController | null = null;
  private llmMessages: S2SLlmMessage[] = [];

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly onUpdate: (view: S2SSessionView) => void,
  ) {}

  getView(): S2SSessionView {
    return this.view;
  }

  async start(input: S2SStartInput): Promise<void> {
    if (this.starting || this.live) {
      return;
    }
    this.starting = true;
    this.reset(input);
    this.ensureAudioContext();
    this.patch({ phase: 'starting' });
    this.setLink('vidu', 'connecting', '创建会话');

    try {
      const response = await s2sApi.createSession({
        engine: 'llm-tts',
        personaId: input.personaId,
        viduModel: input.viduModel,
      });
      const llm = response.llm;
      const tts = response.tts;
      if (!llm) {
        throw new Error('服务端未返回 LLM 配置');
      }
      if (!tts) {
        throw new Error('服务端未返回 MiniMax TTS 配置');
      }
      this.llm = llm;
      this.tts = tts;
      this.sessionId = response.sessionId;
      this.offlineVideos = response.offlineVideos ?? [];
      this.actionLibraryRules = response.actionLibraryRules ?? [];
      this.referenceImageRules = response.referenceImageRules ?? [];
      this.patch({ sessionId: response.sessionId, liveId: response.liveId });
      this.setLink('vidu', 'ok', `live ${response.liveId.slice(0, 10)}…`);
      this.setLink('llm', 'ok', llm.model);
      this.setLink('tts', 'ok', `${tts.model} · ${tts.sampleRate}Hz`);

      await this.connectVidu(response, input.jitterMs);
      await this.connectArtc(response);

      this.live = true;
      this.starting = false;
      this.startedAt = Date.now();
      this.markActivity();
      this.startTimers();
      this.patch({
        phase: 'live',
        micOn: false,
        cameraOn: false,
        cameraStream: null,
        userSpeaking: false,
        micLevel: 0,
      });
      this.pushSystem('会话已开始，输入文字即可对话。');
      if (this.offlineVideos.length > 0) {
        this.pushSystem(
          `离线视频已启用 · ${this.offlineVideos.length} 条触发规则`,
        );
      }
      if (this.actionLibraryRules.length > 0) {
        this.pushSystem(
          `动作库触发已启用 · ${this.actionLibraryRules.length} 条触发规则`,
        );
      }
      if (this.referenceImageRules.length > 0) {
        this.pushSystem(
          `参考图触发已启用 · ${this.referenceImageRules.length} 条触发规则`,
        );
      }
    } catch (error) {
      this.starting = false;
      const message = this.describeError(error);
      logger.error('LLM + TTS 会话启动失败', error);
      await this.failStart(message);
      throw new Error(message);
    }
  }

  async stop(reason = 'user_end'): Promise<void> {
    if (this.view.phase === 'ending' || this.view.phase === 'ended') {
      return;
    }
    this.patch({ phase: 'ending' });
    this.cancelCurrentTurn(false);
    const sessionId = this.sessionId;
    const payload = {
      transcript: this.snapshotTranscript(),
      metrics: this.buildMetrics(),
      actionCount: this.actions,
      durationSec: this.duration(),
    };
    this.teardown(reason);

    if (sessionId) {
      try {
        await s2sApi.stopSession(sessionId, payload);
      } catch (error) {
        logger.error('写入会话记录失败', error);
      }
    }
    this.patch({ phase: 'ended', speaking: false, userSpeaking: false });
    this.pushSystem(
      reason === 'idle_timeout' ? '60 秒无交互，已自动断开。' : '会话已结束。',
    );
  }

  askText(text: string): boolean {
    const value = text.trim();
    if (!value || !this.live) {
      return false;
    }
    if (this.turnActive || this.view.speaking) {
      this.cancelCurrentTurn(true);
    }
    const token = this.turnToken + 1;
    this.turnToken = token;
    this.ensureAudioContext();
    this.resetTurnState();
    this.turnActive = true;
    this.markActivity();
    this.pushChat('user', value);
    void this.runTurn(token, value);
    return true;
  }

  async interrupt(): Promise<void> {
    this.markActivity();
    this.cancelCurrentTurn(true);
    this.actsFired = 0;
  }

  sendActionTest(description: string): boolean {
    const text = description.trim();
    if (!text) {
      return false;
    }
    if (!this.live || !this.vidu) {
      this.pushSystem('手动动作未下发 · 实时会话尚未就绪');
      return false;
    }
    try {
      this.vidu.sendAction(text);
      this.markActivity();
      this.actions += 1;
      logger.info(`手动 type=9：${text}`);
      this.pushAction(`手动 type=9 已下发 · ${text}`);
      return true;
    } catch (error) {
      logger.warn('手动动作下发失败', error);
      this.pushSystem(`手动动作下发失败 · ${text}`);
      return false;
    }
  }

  dispose(): void {
    if (this.live) {
      this.teardown('page_unload');
      return;
    }
    this.cancelCurrentTurn(false);
    this.stopPlayback();
    const context = this.audioContext;
    this.audioContext = null;
    if (context) {
      void context.close().catch(() => undefined);
    }
  }

  private resetTurnState(): void {
    this.actsFired = 0;
    this.turnHasFunctionAction = false;
    this.turnHasOfflineVideo = false;
    this.turnHasLibraryAction = false;
    this.turnHasReferenceImage = false;
    this.turnActionTriggered = false;
    this.turnActionToolName = '';
    this.pendingActions = [];
    this.clearActionTimer();
    this.audioSeen = false;
    this.outputBuffer = '';
  }

  private cancelCurrentTurn(sendInterrupt: boolean): void {
    this.turnToken += 1;
    const abort = this.turnAbort;
    this.turnAbort = null;
    if (abort) {
      try {
        abort.abort();
      } catch {
        // ignore
      }
    }
    this.stopPlayback();
    this.feeder?.clear();
    this.pendingActions = [];
    this.clearActionTimer();
    this.audioSeen = false;
    this.outputBuffer = '';
    this.turnActive = false;
    if (sendInterrupt) {
      try {
        this.vidu?.sendInterrupt();
      } catch (error) {
        logger.warn('发送打断失败', error);
      }
    }
    if (this.view.speaking) {
      this.patch({ speaking: false });
    }
  }

  private reset(input: S2SStartInput): void {
    this.view = {
      ...createInitialView(),
      micOn: false,
      cameraOn: false,
      cameraStream: null,
      userSpeaking: false,
      micLevel: 0,
    };
    this.avatarId = input.avatarId;
    this.offlineVideos = [];
    this.actionLibraryRules = [];
    this.referenceImageRules = [];
    this.llm = null;
    this.tts = null;
    this.view.avatarLabel = input.avatarLabel;
    this.view.voice = input.voice;
    this.actionEnabled = input.actionEnabled;
    this.actionMax = Math.max(0, input.actionMaxPerReply);
    this.sessionId = '';
    this.live = false;
    this.failing = false;
    this.actions = 0;
    this.modelEvents = 0;
    this.activeReferences = [];
    this.referenceQueue = Promise.resolve();
    this.pendingActions = [];
    this.audioSeen = false;
    this.outputBuffer = '';
    this.turnToken += 1;
    this.turnActive = false;
    this.turnAbort = null;
    this.llmMessages = [];
    this.clearActionTimer();
    this.lastActivityAt = 0;
    this.viduDisconnect = null;
    this.reconnectAttempts = 0;
    this.reconnectResult = '';
    this.resetTurnState();
  }

  private async connectVidu(
    response: CreateS2SSessionResponse,
    jitterMs: number,
  ): Promise<void> {
    this.setLink('vidu', 'connecting', '建立信令连接');
    const vidu = new ViduSignaling(
      response.vidu.wsUrl,
      response.vidu.clientSecret,
      response.vidu.liveId,
      {
        onClosed: (detail) => {
          if (this.viduDisconnect && this.reconnectResult === '') {
            this.reconnectResult = 'failed';
          }
          if (this.live) {
            this.pushSystem(detail);
            void this.stop('remote_closed');
          }
        },
        onDisconnected: (diagnostics) => {
          this.viduDisconnect = diagnostics;
          this.reconnectAttempts = 0;
          this.reconnectResult = '';
          this.feeder?.clear();
          this.setLink('vidu', 'connecting', '信令重连中');
          this.pushSystem(
            `${formatViduDisconnect(diagnostics)} · 自动重连中`,
          );
        },
        onReconnecting: (event) => {
          this.reconnectAttempts = event.attempt;
          this.setLink(
            'vidu',
            'connecting',
            `信令重连中 · 第 ${event.attempt} 次`,
          );
        },
        onReconnected: (event) => {
          this.reconnectAttempts = event.attempt;
          this.reconnectResult = 'recovered';
          this.feeder?.clear();
          this.setLink('vidu', 'ok', '信令已重连');
          this.pushSystem(
            `Vidu 信令已重连 · 第 ${event.attempt} 次 / ${event.elapsedMs}ms`,
          );
        },
        onWarning: (message) => this.pushSystem(message),
        onSwitchAvatar: (event) => {
          if (event.stage === 'failed') {
            this.pushSystem(`离线视频播放失败 · ${event.message}`);
          } else if (event.stage === 'finished') {
            this.pushSystem('离线视频播放完成');
          }
        },
      },
    );
    this.vidu = vidu;
    await vidu.connectAndInit();
    this.setLink('vidu', 'ok', '渲染侧已就绪');

    this.feeder = new PcmFeeder((chunk) => this.sendAudio(chunk), jitterMs);
    this.feeder.start();
    this.setLink('feed', 'ok', '24 kHz 定速喂流');
  }

  private async connectArtc(response: CreateS2SSessionResponse): Promise<void> {
    this.setLink('artc', 'connecting', '加入 ARTC 频道');
    this.artc = await joinArtc(response.vidu.rtc, this.video, {
      onVideoReady: (width, height) => {
        this.setLink('artc', 'ok', `${width}×${height}`);
        this.patch({
          videoReady: true,
          metrics: { ...this.view.metrics, videoWidth: width, videoHeight: height },
        });
      },
      onError: (message) => this.setLink('artc', 'error', message),
    });
  }

  private sendAudio(chunk: Uint8Array): void {
    this.vidu?.sendAudio(chunk);
    this.audioSeen = true;
    this.flushPendingActions();
  }

  private async runTurn(token: number, userText: string): Promise<void> {
    const llm = this.llm;
    if (!llm) {
      this.turnActive = false;
      return;
    }
    if (this.llmMessages.length === 0) {
      this.llmMessages.push({ role: 'system', content: llm.instructions });
    }
    this.llmMessages.push({ role: 'user', content: userText });

    let finalText = '';
    for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
      if (token !== this.turnToken || !this.live) {
        return;
      }
      const abort = new AbortController();
      this.turnAbort = abort;
      this.modelEvents += 1;
      let response: S2SLlmChatResponse;
      try {
        response = await s2sApi.chatLlm(
          {
            messages: [...this.llmMessages],
            tools: llm.tools,
            temperature: llm.temperature,
          },
          abort.signal,
        );
      } catch (error) {
        this.turnAbort = null;
        if (token !== this.turnToken) {
          return;
        }
        const message = getApiErrorMessage(error, 'LLM 请求失败');
        logger.error('LLM 请求失败', error);
        this.setLink('llm', 'error', message);
        this.pushSystem(`LLM 请求失败 · ${message}`);
        this.patch({ error: message, speaking: false });
        this.turnActive = false;
        if (/401|403|invalid|access|api.?key|unauthorized/i.test(message)) {
          void this.failRuntime(message);
        }
        return;
      }
      this.turnAbort = null;
      if (token !== this.turnToken) {
        return;
      }
      this.setLink('llm', 'ok', llm.model);
      this.markActivity();

      const toolCalls: S2SLlmToolCall[] = response.message.toolCalls ?? [];
      if (toolCalls.length === 0) {
        finalText = response.message.content ?? '';
        break;
      }
      this.llmMessages.push({
        role: 'assistant',
        content: response.message.content || '',
        tool_calls: toolCalls,
      });
      for (const call of toolCalls) {
        if (token !== this.turnToken) {
          return;
        }
        const result = await this.executeToolCall(call);
        if (token !== this.turnToken) {
          return;
        }
        this.llmMessages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: result,
        });
      }
      this.markActivity();
    }

    if (token !== this.turnToken || !this.live) {
      return;
    }

    const cleaned = this.cleanReply(finalText);
    const text = cleaned || '好的。';
    this.pushChat('assistant', text);
    this.llmMessages.push({ role: 'assistant', content: text });
    await this.speak(token, text);
  }

  private cleanReply(raw: string): string {
    const stream = new ActionTagStream();
    const head = stream.feed(raw || '');
    const tail = stream.flush();
    const tagActions = [...head.actions, ...tail.actions];
    const cleaned = `${head.text}${tail.text}`.trim();
    if (!this.turnHasFunctionAction && this.actionEnabled && this.actionMax > 0) {
      const tagAction = tagActions.find((item) => item.length >= 2);
      const action = tagAction ?? extractSpokenAction(cleaned);
      if (action) {
        logger.warn(`检测到口播动作但未调用 perform_action：${action}`);
        this.pushSystem('口播动作已拦截 · 未调用 perform_action');
      }
    }
    return cleaned;
  }

  private async speak(token: number, text: string): Promise<void> {
    const tts = this.tts;
    if (!tts) {
      this.turnActive = false;
      return;
    }
    this.modelEvents += 1;
    let synth: S2STtsSynthesizeResponse;
    try {
      synth = await s2sApi.synthesizeTts({ text, voiceId: tts.voiceId });
    } catch (error) {
      if (token !== this.turnToken) {
        return;
      }
      const message = getApiErrorMessage(error, 'MiniMax TTS 合成失败');
      logger.error('MiniMax TTS 合成失败', error);
      this.setLink('tts', 'error', message);
      this.pushSystem(`TTS 合成失败 · ${message}`);
      this.patch({ error: message, speaking: false });
      this.pendingActions = [];
      this.clearActionTimer();
      this.turnActive = false;
      if (/401|403|invalid|access|api.?key|unauthorized/i.test(message)) {
        void this.failRuntime(message);
      }
      return;
    }
    if (token !== this.turnToken || !this.live) {
      return;
    }
    this.setLink('tts', 'ok', `${tts.model} · ${tts.sampleRate}Hz`);
    this.markActivity();

    let pcm: Int16Array;
    try {
      pcm = decodePcmBase64(synth.audioBase64);
    } catch (error) {
      logger.error('TTS 音频解码失败', error);
      this.pushSystem('TTS 音频解码失败');
      this.patch({ error: 'TTS 音频解码失败', speaking: false });
      this.turnActive = false;
      return;
    }
    const sampleRate =
      synth.sampleRate > 0 ? synth.sampleRate : tts.sampleRate;
    const durationMs =
      synth.durationMs > 0
        ? synth.durationMs
        : Math.round((pcm.length / Math.max(1, sampleRate)) * 1000);

    this.emitOutputText(text);
    this.flushOutputText();
    this.playPcm(token, pcm, sampleRate, durationMs);
  }

  private playPcm(
    token: number,
    pcm: Int16Array,
    sampleRate: number,
    durationMs: number,
  ): void {
    if (pcm.length > 0) {
      try {
        this.feeder?.push(pcm);
      } catch (error) {
        logger.warn('TTS 音频喂流失败', error);
      }
    }
    const context = this.ensureAudioContext();
    let source: AudioBufferSourceNode | null = null;
    if (context && pcm.length > 0) {
      try {
        const buffer = context.createBuffer(1, pcm.length, sampleRate);
        const channel = buffer.getChannelData(0);
        for (let index = 0; index < pcm.length; index += 1) {
          channel[index] = pcm[index] / 32768;
        }
        const node = context.createBufferSource();
        node.buffer = buffer;
        node.connect(context.destination);
        this.playbackSource = node;
        node.onended = () => {
          if (this.playbackSource === node) {
            this.playbackSource = null;
          }
          this.finishPlayback(token);
        };
        source = node;
        void context.resume().catch(() => undefined);
        node.start();
      } catch (error) {
        logger.warn('本地 TTS 音频播放失败，继续喂流', error);
        source = null;
        this.playbackSource = null;
      }
    }
    this.patch({ speaking: true });
    this.clearSpeakingTimer();
    const fallbackMs = Math.max(300, durationMs + 500);
    this.speakingTimer = window.setTimeout(() => {
      this.speakingTimer = null;
      this.finishPlayback(token);
    }, fallbackMs);
    logger.info(
      `TTS 播放开始 · ${sampleRate}Hz · ${durationMs}ms · ${
        source ? '本地声音 + 喂流' : '仅喂流'
      }`,
    );
  }

  private finishPlayback(token: number): void {
    if (token !== this.turnToken) {
      return;
    }
    this.clearSpeakingTimer();
    this.stopPlaybackSource();
    this.turnActive = false;
    if (this.view.speaking) {
      this.patch({ speaking: false });
    }
  }

  private stopPlaybackSource(): void {
    const source = this.playbackSource;
    this.playbackSource = null;
    if (!source) {
      return;
    }
    source.onended = null;
    try {
      source.stop();
    } catch {
      // 已停止时忽略
    }
    try {
      source.disconnect();
    } catch {
      // ignore
    }
  }

  private stopPlayback(): void {
    this.clearSpeakingTimer();
    this.stopPlaybackSource();
  }

  private clearSpeakingTimer(): void {
    if (this.speakingTimer !== null) {
      window.clearTimeout(this.speakingTimer);
      this.speakingTimer = null;
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.audioContext) {
      if (this.audioContext.state === 'suspended') {
        void this.audioContext.resume().catch(() => undefined);
      }
      return this.audioContext;
    }
    try {
      const context = new AudioContext();
      this.audioContext = context;
      if (context.state === 'suspended') {
        void context.resume().catch(() => undefined);
      }
      return context;
    } catch (error) {
      logger.warn('创建本地音频上下文失败', error);
      return null;
    }
  }

  private async executeToolCall(call: S2SLlmToolCall): Promise<string> {
    const name = call.function?.name ?? '';
    const rawArgs = call.function?.arguments ?? '';
    logger.info(`LLM 工具调用 ${name} · ${rawArgs.slice(0, 120)}`);

    let args: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(rawArgs || '{}');
      if (isRecord(parsed)) {
        args = parsed;
      }
    } catch {
      args = {};
    }

    let result = 'skipped';
    if (ACTION_TOOL_NAMES.has(name) && this.turnActionTriggered) {
      this.turnHasFunctionAction = true;
      result = `本轮已触发动作 function（${this.turnActionToolName}），跳过 ${name}`;
    } else if (name === 'perform_action') {
      this.turnHasFunctionAction = true;
      if (this.turnHasOfflineVideo) {
        result = '本轮已下发离线视频，跳过动作';
      } else if (this.turnHasLibraryAction) {
        result = '本轮已触发动作库，跳过动作';
      } else if (this.turnHasReferenceImage) {
        result = '本轮已触发参考图，跳过动作';
      } else {
        const description = readString(args, 'description').trim();
        if (description.length >= 2 && description.length <= 40) {
          if (this.actsFired < this.actionMax) {
            this.actsFired += 1;
            this.actions += 1;
            this.pushAction(`来自 FC · ${description}`);
            this.queueAction(description);
            this.turnActionTriggered = true;
            this.turnActionToolName = name;
            result = 'done';
          } else {
            result = '本轮动作已达上限，未执行';
          }
        } else {
          this.pushSystem(`函数调用参数无效 · ${rawArgs.slice(0, 80)}`);
          result = '动作描述无效';
        }
      }
    } else if (name === 'play_offline_video') {
      this.turnHasFunctionAction = true;
      const videoIndex = resolveRuleIndex(
        args.video_index,
        this.offlineVideos.length,
      );
      const selected =
        Number.isInteger(videoIndex) &&
        videoIndex >= 1 &&
        videoIndex <= this.offlineVideos.length
          ? this.offlineVideos[videoIndex - 1]
          : null;
      if (this.turnHasReferenceImage) {
        result = '本轮已触发参考图，跳过离线视频';
      } else if (this.offlineVideos.length === 0) {
        result = '当前人设未配置离线视频';
      } else if (!selected) {
        result = `离线视频编号无效，应为 1 到 ${this.offlineVideos.length}`;
      } else if (!this.vidu) {
        result = 'Vidu 信令未连接，无法下发离线视频';
      } else {
        try {
          this.vidu.sendSwitchAvatar({
            avatarId: this.avatarId,
            switchVideos: [selected.videoUrl],
          });
          this.turnHasOfflineVideo = true;
          this.pendingActions = [];
          this.clearActionTimer();
          this.markActivity();
          logger.info(`离线视频下发 → Vidu type=16 · 规则 ${videoIndex}`);
          this.pushAction(`离线视频已下发 · ${selected.triggerCondition}`);
          this.turnActionTriggered = true;
          this.turnActionToolName = name;
          result = 'done';
        } catch (error) {
          logger.warn('离线视频下发失败', error);
          this.pushSystem('离线视频下发失败 · Vidu 信令异常');
          result = '离线视频下发失败';
        }
      }
    } else if (name === 'trigger_action_library') {
      this.turnHasFunctionAction = true;
      const ruleIndex = resolveRuleIndex(
        args.rule_index,
        this.actionLibraryRules.length,
      );
      const selected =
        Number.isInteger(ruleIndex) &&
        ruleIndex >= 1 &&
        ruleIndex <= this.actionLibraryRules.length
          ? this.actionLibraryRules[ruleIndex - 1]
          : null;
      if (this.turnHasLibraryAction) {
        result = '本轮已触发动作库，跳过重复触发';
      } else if (this.turnHasOfflineVideo) {
        result = '本轮已下发离线视频，跳过动作库动作';
      } else if (this.turnHasReferenceImage) {
        result = '本轮已触发参考图，跳过动作库动作';
      } else if (this.actionLibraryRules.length === 0) {
        result = '当前人设未配置动作库触发规则';
      } else if (!selected) {
        result = `动作库触发规则编号无效，应为 1 到 ${this.actionLibraryRules.length}`;
      } else if (selected.actions.length === 0) {
        result = '对应动作库暂无可用动作';
      } else if (!this.vidu) {
        result = 'Vidu 信令未连接，无法下发动作库动作';
      } else {
        const action =
          selected.actions[Math.floor(Math.random() * selected.actions.length)];
        this.turnHasLibraryAction = true;
        this.pendingActions = [];
        this.clearActionTimer();
        this.markActivity();
        this.actions += 1;
        logger.info(
          `动作库触发 → 规则 ${ruleIndex} · ${selected.libraryName} → ${action}`,
        );
        this.pushAction(`动作库已触发 · ${selected.libraryName} → ${action}`);
        this.queueAction(action);
        this.turnActionTriggered = true;
        this.turnActionToolName = name;
        result = 'done';
      }
    } else if (name === 'trigger_reference_image') {
      this.turnHasFunctionAction = true;
      const ruleIndex = resolveRuleIndex(
        args.rule_index,
        this.referenceImageRules.length,
      );
      const selected =
        Number.isInteger(ruleIndex) &&
        ruleIndex >= 1 &&
        ruleIndex <= this.referenceImageRules.length
          ? this.referenceImageRules[ruleIndex - 1]
          : null;
      if (this.turnHasReferenceImage) {
        result = '本轮已触发参考图，跳过重复触发';
      } else if (this.turnHasOfflineVideo) {
        result = '本轮已下发离线视频，跳过参考图';
      } else if (this.turnHasLibraryAction) {
        result = '本轮已触发动作库，跳过参考图';
      } else if (this.referenceImageRules.length === 0) {
        result = '当前人设未配置参考图触发规则';
      } else if (!selected || selected.images.length === 0) {
        result = `参考图触发规则编号无效，应为 1 到 ${this.referenceImageRules.length}`;
      } else if (!this.live || !this.vidu) {
        result = 'Vidu 信令未连接，无法切换参考图';
      } else {
        const candidate =
          selected.images[Math.floor(Math.random() * selected.images.length)];
        this.turnHasReferenceImage = true;
        this.turnActionTriggered = true;
        this.turnActionToolName = name;
        this.pendingActions = [];
        this.clearActionTimer();
        logger.info(
          `参考图触发 → 规则 ${ruleIndex} · ${selected.kind} · ${candidate.fileName}`,
        );
        this.pushSystem(
          `参考图触发 → 规则 ${ruleIndex} · ${
            S2S_REFERENCE_KIND_LABELS[selected.kind]
          } · ${candidate.fileName}`,
        );
        try {
          let imageUri = this.referenceImageDataCache.get(candidate.imageId);
          if (!imageUri) {
            const data = await s2sApi.getReferenceAssetData(candidate.imageId);
            if (!data.dataUri) {
              throw new Error('参考图读取失败');
            }
            imageUri = data.dataUri;
            this.referenceImageDataCache.set(candidate.imageId, imageUri);
          }
          const applied = await this.applyReferenceImages([
            {
              kind: selected.kind,
              imageId: candidate.imageId,
              imageUri,
              fileName: candidate.fileName,
              sizeBytes: candidate.sizeBytes,
              userText: candidate.userText,
            },
          ]);
          if (!applied) {
            this.turnHasReferenceImage = false;
            this.turnActionTriggered = false;
            this.turnActionToolName = '';
          }
          result = applied ? 'done' : '参考图未生效';
        } catch (error) {
          this.turnHasReferenceImage = false;
          this.turnActionTriggered = false;
          this.turnActionToolName = '';
          const message =
            error instanceof Error ? error.message : '参考图读取失败';
          logger.warn('参考图触发失败', error);
          this.pushSystem(`参考图下发失败 · ${message}`);
          result = `参考图下发失败：${message}`;
        }
      }
    } else if (name) {
      this.pushSystem(`未知工具调用 · ${name}`);
      result = 'unsupported_tool';
    }

    logger.info(`LLM 工具结果 ${name} → ${result}`);
    return result;
  }

  private applyReferenceImages(images: S2SReferenceImage[]): Promise<boolean> {
    const next = [...images];
    const task = this.referenceQueue.then(() =>
      this.performReferenceOperation(next),
    );
    this.referenceQueue = task.then(
      () => undefined,
      () => undefined,
    );
    return task;
  }

  private async performReferenceOperation(
    images: S2SReferenceImage[],
  ): Promise<boolean> {
    if (!this.live || !this.vidu) {
      return false;
    }
    const operation = buildReferenceOperation(images, this.activeReferences);
    if (!operation) {
      return true;
    }
    try {
      await this.vidu.sendPromptOperation(operation);
      this.activeReferences = [...images];
      this.markActivity();
      if (images.length === 0) {
        this.pushSystem('参考图已清空');
      } else {
        this.pushSystem(`参考图已生效 · ${referenceKindSummary(images)}`);
      }
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn('参考图操作失败', error);
      if (this.live) {
        this.pushSystem(`参考图下发失败 · ${message}`);
      }
      return false;
    }
  }

  private queueAction(description: string): void {
    this.pendingActions.push(description);
    if (this.audioSeen) {
      this.flushPendingActions();
      return;
    }
    if (this.actionTimer === null) {
      this.actionTimer = window.setTimeout(() => {
        this.actionTimer = null;
        this.flushPendingActions();
      }, ACTION_QUEUE_TIMEOUT_MS);
    }
  }

  private flushPendingActions(): void {
    this.clearActionTimer();
    if (this.pendingActions.length === 0) {
      return;
    }
    const actions = this.pendingActions;
    this.pendingActions = [];
    for (const description of actions) {
      if (!this.vidu) {
        this.pushSystem(`动作未下发 · Vidu 信令未连接：${description}`);
        continue;
      }
      try {
        this.vidu.sendAction(description);
        logger.info(`动作 → Vidu type=9：${description}`);
        this.pushAction(`type=9 已下发 · ${description}`);
      } catch (error) {
        logger.warn('动作下发失败', error);
        this.pushSystem(`动作下发失败 · ${description}`);
      }
    }
  }

  private clearActionTimer(): void {
    if (this.actionTimer !== null) {
      window.clearTimeout(this.actionTimer);
      this.actionTimer = null;
    }
  }

  private emitOutputText(text: string): void {
    if (!text) {
      return;
    }
    this.outputBuffer += text;
    let start = 0;
    let sent = false;
    for (let index = 0; index < this.outputBuffer.length; index += 1) {
      if (!SENTENCE_END.test(this.outputBuffer[index])) {
        continue;
      }
      const sentence = this.outputBuffer.slice(start, index + 1).trim();
      if (sentence) {
        this.sendOutputText(sentence);
        sent = true;
      }
      start = index + 1;
    }
    this.outputBuffer = this.outputBuffer.slice(start);
    if (sent) {
      this.flushPendingActions();
    }
  }

  private flushOutputText(): void {
    const rest = this.outputBuffer.trim();
    this.outputBuffer = '';
    if (rest) {
      this.sendOutputText(rest);
      this.flushPendingActions();
    }
  }

  private sendOutputText(text: string): void {
    try {
      this.vidu?.sendOutputText(text);
      logger.info(`type=10 → Vidu：${text.slice(0, 40)}`);
    } catch (error) {
      logger.warn('输出文本下发失败', error);
    }
  }

  private markActivity(): void {
    this.lastActivityAt = Date.now();
  }

  private startTimers(): void {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
    }
    this.tickTimer = window.setInterval(() => this.tick(), 1000);
  }

  private tick(): void {
    if (!this.live) {
      return;
    }
    if (this.view.speaking || this.view.userSpeaking) {
      this.markActivity();
    }
    if (
      this.lastActivityAt > 0 &&
      Date.now() - this.lastActivityAt >= IDLE_TIMEOUT_MS
    ) {
      logger.info('60 秒无交互，自动结束 Vidu 会话');
      void this.stop('idle_timeout');
      return;
    }
    const stats = this.feeder?.stats();
    this.patch({
      metrics: {
        ...this.view.metrics,
        durationSec: this.duration(),
        fedSec: Math.round(stats?.fedSeconds ?? 0),
        underruns: stats?.underruns ?? 0,
        actions: this.actions,
        qwenEvents: this.modelEvents,
      },
    });
  }

  private async failRuntime(message: string): Promise<void> {
    if (this.failing || !this.live) {
      return;
    }
    this.failing = true;
    const sessionId = this.sessionId;
    const payload = {
      status: 'failed' as const,
      error: message,
      transcript: this.snapshotTranscript(),
      metrics: this.buildMetrics(),
      actionCount: this.actions,
      durationSec: this.duration(),
    };
    this.patch({ phase: 'ending' });
    this.teardown('engine_error');
    if (sessionId) {
      try {
        await s2sApi.updateSession(sessionId, payload);
      } catch (error) {
        logger.error('记录失败会话失败', error);
      }
    }
    this.patch({ phase: 'error', error: message });
  }

  private async failStart(message: string): Promise<void> {
    const sessionId = this.sessionId;
    const payload = {
      status: 'failed' as const,
      error: message,
      transcript: this.snapshotTranscript(),
      metrics: this.buildMetrics(),
      actionCount: this.actions,
      durationSec: this.duration(),
    };
    this.teardown('error');
    if (sessionId) {
      try {
        await s2sApi.updateSession(sessionId, payload);
      } catch (error) {
        logger.error('记录失败会话失败', error);
      }
    }
    this.patch({ phase: 'error', error: message });
  }

  private teardown(reason: string): void {
    this.live = false;
    this.turnToken += 1;
    const abort = this.turnAbort;
    this.turnAbort = null;
    if (abort) {
      try {
        abort.abort();
      } catch {
        // ignore
      }
    }
    this.turnActive = false;
    this.stopPlayback();
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.clearActionTimer();
    this.pendingActions = [];
    this.feeder?.stop();
    this.feeder = null;

    try {
      this.vidu?.hangup(reason);
    } catch {
      // ignore
    }
    this.vidu?.close();
    this.vidu = null;

    this.artc?.leave();
    this.artc = null;

    const context = this.audioContext;
    this.audioContext = null;
    if (context) {
      void context.close().catch(() => undefined);
    }

    this.llm = null;
    this.tts = null;
    this.llmMessages = [];
    this.video.pause();
    this.lastActivityAt = 0;
    this.patch({
      videoReady: false,
      micLevel: 0,
      cameraOn: false,
      cameraStream: null,
      speaking: false,
      userSpeaking: false,
    });
  }

  private duration(): number {
    if (!this.startedAt) {
      return 0;
    }
    return Math.max(0, Math.floor((Date.now() - this.startedAt) / 1000));
  }

  private buildMetrics(): S2SMetrics {
    const stats = this.feeder?.stats();
    const disconnect = this.viduDisconnect;
    const disconnectMetrics: Partial<S2SMetrics> =
      disconnect === null
        ? {}
        : {
            disconnectedAt: disconnect.disconnectedAt,
            disconnectCode: disconnect.code,
            ...(disconnect.reason
              ? { disconnectReason: disconnect.reason }
              : {}),
            disconnectWasClean: disconnect.wasClean,
            disconnectOnline: disconnect.online,
            disconnectVisibility: disconnect.visibility,
            disconnectConnectedMs: disconnect.connectedMs,
            ...(disconnect.lastMessageAgoMs === null
              ? {}
              : { disconnectLastMessageAgoMs: disconnect.lastMessageAgoMs }),
            ...(disconnect.lastSendAgoMs === null
              ? {}
              : { disconnectLastSendAgoMs: disconnect.lastSendAgoMs }),
            reconnectAttempts: this.reconnectAttempts,
            ...(this.reconnectResult
              ? { reconnectResult: this.reconnectResult }
              : {}),
          };
    return {
      ...this.view.metrics,
      ...disconnectMetrics,
      durationSec: this.duration(),
      fedSec: Math.round(stats?.fedSeconds ?? this.view.metrics.fedSec),
      underruns: stats?.underruns ?? this.view.metrics.underruns,
      actions: this.actions,
      qwenEvents: this.modelEvents,
    };
  }

  private snapshotTranscript(): {
    role: S2SChatRole;
    text: string;
    at: string;
  }[] {
    return this.view.messages
      .filter((message) => message.text.trim().length > 0)
      .slice(-500)
      .map((message) => ({
        role: message.role,
        text: message.text,
        at: message.at,
      }));
  }

  private patch(partial: Partial<S2SSessionView>): void {
    this.view = { ...this.view, ...partial };
    this.onUpdate({
      ...this.view,
      messages: [...this.view.messages],
      links: { ...this.view.links },
      metrics: { ...this.view.metrics },
    });
  }

  private setLink(key: S2SLinkKey, status: S2SLinkStatus, detail: string): void {
    this.patch({
      links: {
        ...this.view.links,
        [key]: { status, detail },
      },
    });
  }

  private pushSystem(text: string): void {
    const message = {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'system' as const,
      text,
      at: new Date().toISOString(),
    };
    this.patch({ messages: [...this.view.messages.slice(-300), message] });
  }

  private pushAction(text: string): void {
    const message = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'system' as const,
      text,
      at: new Date().toISOString(),
      tone: 'action' as const,
    };
    this.patch({ messages: [...this.view.messages.slice(-300), message] });
  }

  private pushChat(role: 'user' | 'assistant', text: string): void {
    const message = {
      id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role,
      text,
      at: new Date().toISOString(),
    };
    this.patch({ messages: [...this.view.messages.slice(-300), message] });
  }

  private describeError(error: unknown): string {
    const apiMessage = getApiErrorMessage(error, '');
    if (apiMessage) {
      return apiMessage;
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return '会话启动失败';
  }
}
