import { logger } from '@lark-apaas/client-toolkit/logger';

import type {
  CreateS2SSessionResponse,
  QwenRealtimeConfig,
  S2SActionLibraryRuleConfig,
  S2SReconnectAttemptDiagnostic,
  S2SOfflineVideoConfig,
  S2SReferenceImageRuleConfig,
} from '@shared/api.interface';

import { s2sApi } from '@client/src/api/s2s';
import { getApiErrorMessage } from '@client/src/lib/api-error';

import { extractSpokenAction } from './action-fallback';
import { ActionTagStream } from './action-stream';
import { joinArtc, type ArtcSession } from './artc';
import { PcmFeeder } from './audio-feeder';
import { QwenRtcClient, type QwenEvent } from './qwen-rtc';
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

interface TextToolCall {
  name: string;
  arguments: string;
}

function extractTextToolCalls(raw: string): {
  text: string;
  calls: TextToolCall[];
} {
  const calls: TextToolCall[] = [];
  const invokePattern =
    /<invoke(?:\s+name=["']?([^"'>\s]+)["']?)?\s*>([\s\S]*?)<\/invoke>/gi;
  let text = raw.replace(
    invokePattern,
    (match: string, name: string | undefined, body: string) => {
      void match;
      const toolName = (name ?? '').trim() || 'perform_action';
      calls.push({ name: toolName, arguments: body.trim() });
      return ' ';
    },
  );
  const toolCallPattern = /<tool_call>([\s\S]*?)<\/tool_call>/gi;
  text = text.replace(toolCallPattern, (match: string, body: string) => {
    void match;
    try {
      const parsed: unknown = JSON.parse(body.trim());
      if (isRecord(parsed)) {
        const fn = isRecord(parsed.function) ? parsed.function : parsed;
        const name = readString(fn, 'name');
        const rawArgs = fn.arguments;
        const args =
          typeof rawArgs === 'string'
            ? rawArgs
            : rawArgs === undefined
              ? ''
              : JSON.stringify(rawArgs);
        if (name) {
          calls.push({ name, arguments: args });
        }
      }
    } catch {
      // ignore malformed tool call text
    }
    return ' ';
  });
  return { text: text.replace(/\s{2,}/g, ' ').trim(), calls };
}

const IDLE_TIMEOUT_MS = 60_000;
const ACTION_TOOL_NAME = 'perform_action';
const SPOKEN_TOOL_TEXT = /<\s*(invoke|tool_call)\b/i;

export class S2SSessionEngine {
  private view: S2SSessionView = createInitialView();
  private sessionId = '';
  private avatarId = '';
  private offlineVideos: S2SOfflineVideoConfig[] = [];
  private actionLibraryRules: S2SActionLibraryRuleConfig[] = [];
  private referenceImageRules: S2SReferenceImageRuleConfig[] = [];
  private live = false;
  private starting = false;
  private failing = false;

  private micStream: MediaStream | null = null;
  private cameraStream: MediaStream | null = null;
  private activeReferences: S2SReferenceImage[] = [];
  private referenceImageDataCache = new Map<string, string>();
  private referenceQueue: Promise<void> = Promise.resolve();
  private micContext: AudioContext | null = null;
  private micAnalyser: AnalyserNode | null = null;
  private meterTimer: number | null = null;

  private remoteContext: AudioContext | null = null;
  private remoteNode: ScriptProcessorNode | null = null;
  private feeder: PcmFeeder | null = null;

  private vidu: ViduSignaling | null = null;
  private viduDisconnect: ViduDisconnectDiagnostics | null = null;
  private reconnectAttempts = 0;
  private reconnectResult: 'recovered' | 'failed' | '' = '';
  private reconnectAttemptDetails: S2SReconnectAttemptDiagnostic[] = [];
  private artc: ArtcSession | null = null;
  private qwen: QwenRtcClient | null = null;

  private tickTimer: number | null = null;
  private startedAt = 0;
  private lastActivityAt = 0;
  private upstreamSec = 0;
  private actions = 0;
  private qwenEvents = 0;
  private responseAudioChunks = 0;
  private responseAudioBytes = 0;
  private micOn = true;
  private cameraOn = false;

  private actsFired = 0;
  private actionEnabled = true;
  private actionMax = 2;
  private turnHasFunctionAction = false;
  private turnHasOfflineVideo = false;
  private turnHasReferenceImage = false;
  private turnActionTriggered = false;
  private turnActionToolName = '';
  private spokenTagActions: string[] = [];
  private lastReplyText = '';
  private fallbackChecked = false;
  private pendingResponseCreate = false;
  private responseSpoken = false;
  private toolDeltas = new Map<string, string>();
  private pendingActions: string[] = [];
  private responseFinalized = false;
  private toolTextInterrupted = false;
  private viduModel: S2SStartInput['viduModel'] = 'vidu-s2';

  private tagStream = new ActionTagStream();
  private replyDraft = '';
  private userDraft = '';
  private draftIds: Record<'user' | 'assistant', string> = {
    user: '',
    assistant: '',
  };
  private seenCalls = new Set<string>();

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
    this.patch({ phase: 'starting' });

    try {
      await this.startMic();
      this.setLink('mic', 'ok', '麦克风已授权');

      const response = await s2sApi.createSession({
        engine: input.engine,
        personaId: input.personaId,
        viduModel: input.viduModel,
      });
      this.sessionId = response.sessionId;
      this.offlineVideos = response.offlineVideos ?? [];
      this.actionLibraryRules = response.actionLibraryRules ?? [];
      this.referenceImageRules = response.referenceImageRules ?? [];
      this.patch({ sessionId: response.sessionId, liveId: response.liveId });
      this.setLink('vidu', 'ok', `live ${response.liveId.slice(0, 10)}…`);

      await this.connectVidu(response, input.jitterMs);
      await this.connectArtc(response);
      if (!response.qwen) {
        throw new Error('Qwen 实时会话配置缺失');
      }
      await this.connectQwen(response.qwen);

      this.live = true;
      this.starting = false;
      this.startedAt = Date.now();
      this.markActivity();
      this.startTimers();
      this.patch({ phase: 'live' });
      this.pushSystem('会话已开始，直接说话即可。');
      this.pushSystem(`Vidu 模型 · ${this.viduModel}`);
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
      await this.failStart(message);
      throw new Error(message);
    }
  }

  async stop(reason = 'user_end'): Promise<void> {
    if (this.view.phase === 'ending' || this.view.phase === 'ended') {
      return;
    }
    this.patch({ phase: 'ending' });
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

  async interrupt(): Promise<void> {
    this.markActivity();
    this.feeder?.clear();
    this.tagStream = new ActionTagStream();
    this.actsFired = 0;
    try {
      this.vidu?.sendInterrupt();
    } catch (error) {
      logger.warn('发送打断失败', error);
    }
    if (this.view.speaking) {
      this.patch({ speaking: false });
    }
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

  applyReferenceImages(images: S2SReferenceImage[]): Promise<boolean> {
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

  toggleMic(): boolean {
    this.micOn = !this.micOn;
    this.micStream?.getAudioTracks().forEach((track) => {
      track.enabled = this.micOn;
    });
    this.patch({ micOn: this.micOn });
    this.markActivity();
    return this.micOn;
  }

  async toggleCamera(): Promise<boolean> {
    if (!this.live || !this.qwen) {
      this.pushSystem('摄像头切换失败 · 实时会话尚未就绪');
      return false;
    }
    this.markActivity();
    if (this.cameraOn) {
      try {
        await this.qwen.setCameraTrack(null);
      } catch (error) {
        logger.warn('关闭摄像头视频轨失败', error);
      }
      this.stopCameraStream();
      this.cameraOn = false;
      this.patch({ cameraOn: false, cameraStream: null });
      logger.info('摄像头已关闭');
      return false;
    }

    this.stopCameraStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15, max: 15 },
          facingMode: 'user',
        },
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      if (!track) {
        stream.getTracks().forEach((item) => item.stop());
        throw new Error('没有可用的摄像头画面');
      }
      const attached = await this.qwen.setCameraTrack(track);
      if (!attached) {
        stream.getTracks().forEach((item) => item.stop());
        throw new Error('视频轨未建立');
      }
      this.cameraStream = stream;
      this.cameraOn = true;
      this.patch({ cameraOn: true, cameraStream: stream });
      logger.info('摄像头已开启');
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : '摄像头不可用';
      this.pushSystem(`摄像头开启失败 · ${message}`);
      logger.warn('摄像头开启失败', error);
      throw new Error(message);
    }
  }

  askText(text: string): boolean {
    const value = text.trim();
    if (!value || !this.qwen) {
      return false;
    }
    const sent = this.qwen.sendJson({
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text: value }],
      },
    });
    if (!sent) {
      return false;
    }
    this.turnHasFunctionAction = false;
    this.turnHasOfflineVideo = false;
    this.turnHasReferenceImage = false;
    this.turnActionTriggered = false;
    this.turnActionToolName = '';
    this.spokenTagActions = [];
    this.lastReplyText = '';
    this.fallbackChecked = false;
    this.qwen.sendJson({ type: 'response.create' });
    this.markActivity();
    this.finalizeDraft('user', value);
    return true;
  }

  dispose(): void {
    if (this.live) {
      this.teardown('page_unload');
    }
  }

  private reset(input: S2SStartInput): void {
    this.view = createInitialView();
    this.avatarId = input.avatarId;
    this.viduModel = input.viduModel;
    this.offlineVideos = [];
    this.actionLibraryRules = [];
    this.referenceImageRules = [];
    this.view.avatarLabel = input.avatarLabel;
    this.view.voice = input.voice;
    this.actionEnabled = input.actionEnabled;
    this.actionMax = Math.max(1, input.actionMaxPerReply);
    this.sessionId = '';
    this.live = false;
    this.failing = false;
    this.actions = 0;
    this.qwenEvents = 0;
    this.responseAudioChunks = 0;
    this.responseAudioBytes = 0;
    this.upstreamSec = 0;
    this.actsFired = 0;
    this.turnHasFunctionAction = false;
    this.turnHasOfflineVideo = false;
    this.turnHasReferenceImage = false;
    this.turnActionTriggered = false;
    this.turnActionToolName = '';
    this.spokenTagActions = [];
    this.lastReplyText = '';
    this.fallbackChecked = false;
    this.pendingResponseCreate = false;
    this.responseSpoken = false;
    this.toolDeltas.clear();
    this.pendingActions = [];
    this.responseFinalized = false;
    this.toolTextInterrupted = false;
    this.lastActivityAt = 0;
    this.tagStream = new ActionTagStream();
    this.replyDraft = '';
    this.userDraft = '';
    this.draftIds = { user: '', assistant: '' };
    this.seenCalls.clear();
    this.micOn = true;
    this.cameraOn = false;
    this.activeReferences = [];
    this.referenceQueue = Promise.resolve();
    this.viduDisconnect = null;
    this.reconnectAttempts = 0;
    this.reconnectResult = '';
    this.reconnectAttemptDetails = [];
    this.stopCameraStream();
  }

  private stopCameraStream(): void {
    this.cameraStream?.getTracks().forEach((track) => track.stop());
    this.cameraStream = null;
  }

  private async startMic(): Promise<void> {
    const context = new AudioContext();
    this.micContext = context;
    if (context.state === 'suspended') {
      await context.resume().catch(() => undefined);
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });
    this.micStream = stream;
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    this.micAnalyser = analyser;
    this.meterTimer = window.setInterval(() => this.updateMeter(), 120);
  }

  private updateMeter(): void {
    const analyser = this.micAnalyser;
    if (!analyser) {
      return;
    }
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const value of data) {
      const centered = (value - 128) / 128;
      sum += centered * centered;
    }
    const rms = Math.sqrt(sum / data.length);
    this.patch({ micLevel: Math.min(1, rms * 5) });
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
          this.reconnectAttemptDetails = [];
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
        onReconnectAttempt: (attempt) => {
          this.reconnectAttemptDetails = [
            ...this.reconnectAttemptDetails,
            attempt,
          ].slice(-8);
          const message = `Vidu 重连第 ${attempt.attempt} 次 · ${attempt.outcome}`;
          if (attempt.outcome === 'conn_init_ack') {
            logger.info(message, attempt);
          } else {
            logger.warn(message, attempt);
          }
        },
        onReconnected: (event) => {
          this.reconnectAttempts = event.attempt;
          this.reconnectResult = 'recovered';
          this.feeder?.restartPacing();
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

  private async connectQwen(config: QwenRealtimeConfig): Promise<void> {
    this.setLink('qwen', 'connecting', '交换 SDP');
    const client = new QwenRtcClient({
      onEvent: (event) => this.handleQwenEvent(event),
      onRemoteAudio: (stream) => this.captureRemoteAudio(stream),
      onState: (state, detail) => {
        if (state === 'connected') {
          this.setLink('qwen', 'ok', `${config.model}`);
        } else if (state === 'error') {
          this.setLink('qwen', 'error', detail ?? '连接异常');
        } else {
          this.setLink('qwen', 'connecting', detail ?? '连接中');
        }
      },
    });
    this.qwen = client;
    if (!this.micStream) {
      throw new Error('麦克风未就绪');
    }
    await client.connect(
      this.micStream,
      async (offerSdp) => {
        const result = await s2sApi.exchangeSdp(this.sessionId, offerSdp);
        return result.sdp;
      },
      config,
    );
    this.setLink('qwen', 'ok', config.model);
  }

  private sendAudio(chunk: Uint8Array): void {
    this.vidu?.sendAudio(chunk);
  }

  private captureRemoteAudio(stream: MediaStream): void {
    if (this.remoteContext) {
      return;
    }
    const context = new AudioContext({ sampleRate: 24000 });
    this.remoteContext = context;
    context.resume().catch(() => undefined);
    const resume = (): void => {
      context.resume().catch(() => undefined);
    };
    document.addEventListener('pointerdown', resume, { once: true });
    const source = context.createMediaStreamSource(stream);
    const processor = context.createScriptProcessor(2048, 1, 1);
    this.remoteNode = processor;
    processor.onaudioprocess = (event) => {
      if (!this.live || !this.feeder) {
        return;
      }
        const input = event.inputBuffer.getChannelData(0);
        const pcm = new Int16Array(input.length);
      for (let index = 0; index < input.length; index += 1) {
        const clamped = Math.max(-1, Math.min(1, input[index]));
        pcm[index] = clamped < 0 ? clamped * 32768 : clamped * 32767;
      }
      if (this.toolTextInterrupted) {
        return;
      }
      this.responseAudioChunks += 1;
      this.responseAudioBytes += pcm.byteLength;
      this.feeder.push(pcm);
    };
    const sink = context.createGain();
    sink.gain.value = 0;
    source.connect(processor);
    processor.connect(sink);
    sink.connect(context.destination);
  }

  private handleQwenEvent(event: QwenEvent): void {
    const type = event.type;
    if (!type) {
      return;
    }
    this.qwenEvents += 1;
    if (type.startsWith('response.') && !type.includes('.delta')) {
      logger.info('Qwen 事件', type);
    }

    if (type === 'error') {
      const error = isRecord(event.error) ? event.error : event;
      const message =
        [readString(error, 'code'), readString(error, 'message')]
          .filter(Boolean)
          .join(' ') || 'Qwen 返回错误';
      this.pushSystem(`引擎错误：${message}`);
      this.patch({ error: message });
      const code = readString(error, 'code');
      if (/401|403|invalid|access|api.?key/i.test(`${code} ${message}`)) {
        void this.failRuntime(message);
      }
      return;
    }

    if (type === 'session.updated') {
      const session = isRecord(event.session) ? event.session : {};
      const hasTools = Array.isArray(session.tools);
      const tools: unknown[] = Array.isArray(session.tools) ? session.tools : [];
      const names = tools
        .map((tool: unknown) => {
          if (!isRecord(tool) || !isRecord(tool.function)) {
            return '';
          }
          return readString(tool.function, 'name');
        })
        .filter((name: string) => name.length > 0);
      this.pushSystem(
        names.length > 0
          ? `Qwen 工具已注册 · ${names.join(', ')}`
          : hasTools
            ? 'Qwen 会话已确认 · 未注册工具'
            : 'Qwen 会话配置已确认',
      );
      return;
    }

    if (type === 'input_audio_buffer.speech_started') {
      this.markActivity();
      this.patch({ userSpeaking: true, speaking: false });
      this.pendingActions = [];
      this.responseFinalized = false;
      this.toolTextInterrupted = false;
      this.responseAudioChunks = 0;
      this.responseAudioBytes = 0;
    this.turnHasFunctionAction = false;
    this.turnHasOfflineVideo = false;
    this.turnHasReferenceImage = false;
    this.turnActionTriggered = false;
    this.turnActionToolName = '';
    this.spokenTagActions = [];
    this.lastReplyText = '';
    this.fallbackChecked = true;
      if (this.draftIds.assistant) {
        this.finalizeDraft('assistant', this.replyDraft);
        this.replyDraft = '';
      }
      void this.interrupt();
      return;
    }

    if (type === 'input_audio_buffer.speech_stopped') {
      this.patch({ userSpeaking: false });
      return;
    }

    if (type.endsWith('input_audio_transcription.delta')) {
      this.markActivity();
      const text = readString(event, 'text');
      const stash = readString(event, 'stash');
      this.userDraft = `${text}${stash}`.slice(-500);
      if (this.userDraft.trim()) {
        this.upsertDraft('user', this.userDraft);
      }
      return;
    }

    if (type.endsWith('input_audio_transcription.completed')) {
      const finalText =
        readString(event, 'transcript') || this.userDraft || readString(event, 'text');
      if (finalText.trim()) {
        this.finalizeDraft('user', finalText);
      }
      this.userDraft = '';
      return;
    }

    if (type === 'response.created') {
      this.markActivity();
      this.actsFired = 0;
      this.responseSpoken = false;
      this.responseFinalized = false;
      this.toolTextInterrupted = false;
      this.responseAudioChunks = 0;
      this.responseAudioBytes = 0;
      this.pendingResponseCreate = false;
      this.turnHasOfflineVideo = false;
      this.turnHasReferenceImage = false;
      this.spokenTagActions = [];
      this.lastReplyText = '';
      this.fallbackChecked = false;
      this.patch({ speaking: true });
      return;
    }

    if (type === 'response.function_call_arguments.delta') {
      const key = readString(event, 'item_id') || readString(event, 'call_id');
      const delta = readString(event, 'delta');
      if (key && delta) {
        this.toolDeltas.set(key, `${this.toolDeltas.get(key) ?? ''}${delta}`);
      }
      return;
    }

    if (type === 'response.done') {
      const response = isRecord(event.response) ? event.response : {};
      const output: unknown[] = Array.isArray(response.output)
        ? response.output
        : [];
      const outputTypes = output
        .map((item: unknown) => (isRecord(item) ? readString(item, 'type') : ''))
        .filter((value: string) => value.length > 0);
      const functionCalls = output
        .filter(
          (item: unknown): item is Record<string, unknown> =>
            isRecord(item) && item.type === 'function_call',
        )
        .map((item: Record<string, unknown>) => {
          const fn = isRecord(item.function) ? item.function : item;
          return {
            name: readString(fn, 'name'),
            arguments: readString(fn, 'arguments').slice(0, 200),
          };
        });
      const responseText = this.extractResponseText(output);
      logger.info(
        'Qwen response.done',
        JSON.stringify({
          outputTypes,
          text: responseText.slice(0, 200),
          functionCalls,
          audioChunks: this.responseAudioChunks,
          audioBytes: this.responseAudioBytes,
        }),
      );
      const assistantText = this.replyDraft.trim() || responseText;
      const extracted = extractTextToolCalls(assistantText);
      const cleanAssistantText = extracted.text;
      const hasSpoken = this.responseSpoken || Boolean(assistantText);
      this.responseSpoken = hasSpoken;
      if (assistantText) {
        this.lastReplyText = cleanAssistantText || assistantText;
      }
      extracted.calls.forEach((call: TextToolCall) => {
        void this.handleToolCall({
          name: call.name,
          arguments: call.arguments,
        });
      });
      output.forEach((item: unknown) => {
        if (isRecord(item) && item.type === 'function_call') {
          void this.handleToolCall(item);
        }
      });
      if (
        !this.responseFinalized &&
        (cleanAssistantText || extracted.calls.length > 0)
      ) {
        if (cleanAssistantText) {
          this.finalizeDraft('assistant', cleanAssistantText);
        } else if (this.draftIds.assistant) {
          this.finalizeDraft('assistant', '');
        }
        this.responseFinalized = true;
      } else if (this.draftIds.assistant && !this.responseFinalized) {
        this.finalizeDraft('assistant', this.replyDraft);
      }
      this.replyDraft = '';
      this.patch({ speaking: false });
      this.maybeWarnSpokenAction(output);
      if (
        !assistantText &&
        functionCalls.length === 0 &&
        this.responseAudioBytes === 0
      ) {
        logger.warn('Qwen 本轮无文本、FC 与音频输出');
        this.pushSystem('Omini 本轮未返回文本、FC 或音频');
      }
      if (this.pendingResponseCreate) {
        this.pendingResponseCreate = false;
        if (!hasSpoken) {
          this.qwen?.sendJson({ type: 'response.create' });
        } else {
          logger.info('本轮已播报，跳过 function call 后的续答');
        }
      }
      return;
    }

    if (type.includes('audio_transcript.delta') || type.endsWith('output_text.delta')) {
      const delta = readString(event, 'delta') || readString(event, 'text');
      if (!delta) {
        return;
      }
      this.responseSpoken = true;
      const parsed = this.tagStream.feed(delta);
      if (parsed.actions.length > 0) {
        this.spokenTagActions.push(...parsed.actions);
      }
      if (parsed.text) {
        this.replyDraft += parsed.text;
        this.upsertDraft('assistant', this.replyDraft);
      }
      if (SPOKEN_TOOL_TEXT.test(this.replyDraft)) {
        this.suppressSpokenToolText();
      }
      return;
    }

    if (type.includes('audio_transcript.done') || type.endsWith('output_text.done')) {
      const parsed = this.tagStream.flush();
      if (parsed.actions.length > 0) {
        this.spokenTagActions.push(...parsed.actions);
      }
      const eventText =
        readString(event, 'transcript') || readString(event, 'text');
      let finalText = `${this.replyDraft}${parsed.text}`.trim();
      if (!finalText && eventText) {
        const fallback = new ActionTagStream();
        const fed = fallback.feed(eventText);
        const rest = fallback.flush();
        const actions = [...fed.actions, ...rest.actions];
        if (actions.length > 0) {
          this.spokenTagActions.push(...actions);
        }
        finalText = `${fed.text}${rest.text}`.trim();
      }
      if (finalText && !this.responseFinalized) {
        const extracted = extractTextToolCalls(finalText);
        extracted.calls.forEach((call: TextToolCall) => {
          void this.handleToolCall({
            name: call.name,
            arguments: call.arguments,
          });
        });
        const cleanText = extracted.text;
        this.responseSpoken = true;
        this.responseFinalized = true;
        this.lastReplyText = cleanText || finalText;
        if (cleanText) {
          this.finalizeDraft('assistant', cleanText);
        } else if (this.draftIds.assistant) {
          this.finalizeDraft('assistant', '');
        }
      }
      this.replyDraft = '';
      return;
    }

    if (
      type.endsWith('function_call_arguments.done') ||
      (type === 'response.output_item.done' &&
        isRecord(event.item) &&
        event.item.type === 'function_call')
    ) {
      const item = type === 'response.output_item.done' && isRecord(event.item)
        ? event.item
        : event;
      void this.handleToolCall(item);
    }
  }

  private suppressSpokenToolText(): void {
    if (this.toolTextInterrupted) {
      return;
    }
    this.toolTextInterrupted = true;
    this.feeder?.clear();
    try {
      this.vidu?.sendInterrupt();
      this.pushSystem('检测到工具调用被读进语音，已打断并按 FC 下发');
    } catch (error) {
      logger.warn('打断口播工具调用失败', error);
    }
  }

  private async handleToolCall(item: Record<string, unknown>): Promise<void> {
    logger.info('function call 收到', JSON.stringify(item));
    const fn = isRecord(item.function) ? item.function : item;
    const callId = readString(item, 'call_id');
    const itemId = readString(item, 'item_id');
    const name = readString(fn, 'name');
    const rawArgs =
      readString(fn, 'arguments') || (itemId ? this.toolDeltas.get(itemId) ?? '' : '');
    const key =
      callId || readString(item, 'id') || `fp:${name}:${rawArgs.slice(0, 80)}`;
    if (this.seenCalls.has(key)) {
      return;
    }
    this.seenCalls.add(key);

    let args: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(rawArgs || '{}') as unknown;
      if (isRecord(parsed)) {
        args = parsed;
      }
    } catch {
      args = {};
    }

    let result = 'skipped';
    if (name === ACTION_TOOL_NAME && this.turnActionTriggered) {
      this.turnHasFunctionAction = true;
      result = `本轮已触发动作 function（${this.turnActionToolName}），跳过 ${name}`;
    } else if (name === 'perform_action') {
      this.turnHasFunctionAction = true;
      const description = readString(args, 'description').trim();
      if (description.length >= 2 && description.length <= 40) {
        if (this.actsFired < Math.max(1, this.actionMax)) {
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
    } else if (name === 'trigger_action_library') {
      this.turnHasFunctionAction = true;
      if (this.turnActionTriggered) {
        result = `本轮已触发动作 function（${this.turnActionToolName}），跳过 ${name}`;
      } else {
        const rawIndex = args.rule_index;
        const parsedIndex =
          typeof rawIndex === 'number'
            ? Math.trunc(rawIndex)
            : typeof rawIndex === 'string' && rawIndex.trim() !== ''
              ? Number(rawIndex)
              : NaN;
        const ruleIndex =
          !Number.isFinite(parsedIndex) && this.actionLibraryRules.length === 1
            ? 1
            : parsedIndex;
        const selected =
          Number.isInteger(ruleIndex) &&
          ruleIndex >= 1 &&
          ruleIndex <= this.actionLibraryRules.length
            ? this.actionLibraryRules[ruleIndex - 1]
            : null;
        if (this.actionLibraryRules.length === 0) {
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
      }
    } else if (name === 'play_offline_video') {
      const rawIndex = args.video_index;
      const parsedIndex =
        typeof rawIndex === 'number'
          ? Math.trunc(rawIndex)
          : typeof rawIndex === 'string' && rawIndex.trim() !== ''
            ? Number(rawIndex)
            : NaN;
      const videoIndex =
        !Number.isFinite(parsedIndex) && this.offlineVideos.length === 1
          ? 1
          : parsedIndex;
      const selected =
        Number.isInteger(videoIndex) &&
        videoIndex >= 1 &&
        videoIndex <= this.offlineVideos.length
          ? this.offlineVideos[videoIndex - 1]
          : null;
      if (this.turnHasOfflineVideo) {
        result = '本轮已下发离线视频，跳过重复触发';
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
          this.markActivity();
          logger.info(`离线视频下发 → Vidu type=16 · 规则 ${videoIndex}`);
          this.pushAction(`离线视频已下发 · ${selected.triggerCondition}`);
          result = 'done';
        } catch (error) {
          logger.warn('离线视频下发失败', error);
          this.pushSystem('离线视频下发失败 · Vidu 信令异常');
          result = '离线视频下发失败';
        }
      }
    } else if (name === 'trigger_reference_image') {
      const rawIndex = args.rule_index;
      const parsedIndex =
        typeof rawIndex === 'number'
          ? Math.trunc(rawIndex)
          : typeof rawIndex === 'string' && rawIndex.trim() !== ''
            ? Number(rawIndex)
            : NaN;
      const ruleIndex =
        !Number.isFinite(parsedIndex) && this.referenceImageRules.length === 1
          ? 1
          : parsedIndex;
      const selected =
        Number.isInteger(ruleIndex) &&
        ruleIndex >= 1 &&
        ruleIndex <= this.referenceImageRules.length
          ? this.referenceImageRules[ruleIndex - 1]
          : null;
      if (this.turnHasReferenceImage) {
        result = '本轮已触发参考图，跳过重复触发';
      } else if (this.referenceImageRules.length === 0) {
        result = '当前人设未配置参考图触发规则';
      } else if (!selected || selected.images.length === 0) {
        result = `参考图触发规则编号无效，应为 1 到 ${this.referenceImageRules.length}`;
      } else if (!this.live || !this.vidu) {
        result = 'Vidu 信令未连接，无法切换参考图';
      } else {
        const candidate =
          selected.images[
            Math.floor(Math.random() * selected.images.length)
          ];
        this.turnHasReferenceImage = true;
        logger.info(
          `参考图触发 → 规则 ${ruleIndex} · ${selected.kind} · ${candidate.fileName}`,
        );
        this.pushSystem(
          `参考图触发 → 规则 ${ruleIndex} · ${S2S_REFERENCE_KIND_LABELS[selected.kind]} · ${candidate.fileName}`,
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
          }
          result = applied ? 'done' : '参考图未生效';
        } catch (error) {
          this.turnHasReferenceImage = false;
          const message =
            error instanceof Error ? error.message : '参考图读取失败';
          logger.warn('参考图触发失败', error);
          this.pushSystem(`参考图下发失败 · ${message}`);
          result = `参考图下发失败：${message}`;
        }
      }
    } else if (name) {
      this.pushSystem(`未知工具调用 · ${name}`);
    }

    const qwen = this.qwen;
    if (!callId || !qwen) {
      return;
    }
    qwen.sendJson({
      type: 'conversation.item.create',
      item: {
        type: 'function_call_output',
        call_id: callId,
        output: result,
      },
    });
    if (this.view.speaking) {
      this.pendingResponseCreate = true;
    } else if (!this.responseSpoken) {
      qwen.sendJson({ type: 'response.create' });
    } else {
      logger.info('本轮已播报，跳过 function call 后的续答');
    }
  }

  private maybeWarnSpokenAction(output: unknown[] = []): void {
    if (this.fallbackChecked) {
      return;
    }
    this.fallbackChecked = true;
    if (!this.actionEnabled || this.turnHasFunctionAction || this.actionMax <= 0) {
      return;
    }
    const tagAction = this.spokenTagActions.find(
      (item: string) => item.length >= 2,
    );
    const text = this.lastReplyText || this.extractResponseText(output);
    const action = tagAction ?? extractSpokenAction(text);
    if (!action) {
      return;
    }
    logger.warn(`检测到口播动作但未调用 perform_action：${action}`);
    this.pushSystem('口播动作已拦截 · 未调用 perform_action');
  }

  private extractResponseText(output: unknown[]): string {
    const parts: string[] = [];
    output.forEach((item: unknown) => {
      if (!isRecord(item)) {
        return;
      }
      const directText =
        readString(item, 'transcript') || readString(item, 'text');
      if (directText) {
        parts.push(directText);
      }
      const content = Array.isArray(item.content) ? item.content : [];
      content.forEach((part: unknown) => {
        if (!isRecord(part)) {
          return;
        }
        const text = readString(part, 'transcript') || readString(part, 'text');
        if (text) {
          parts.push(text);
        }
      });
    });
    return parts.join(' ').trim();
  }

  private queueAction(description: string): void {
    this.pendingActions.push(description);
    this.flushPendingActions();
  }

  private flushPendingActions(): void {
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
      const summary = (operation.images ?? [])
        .map(
          (item) =>
            `${item.kind ?? '-'}:${item.image_id}:${item.user_text ?? ''}:${
              item.image_uri ? `dataUri(${item.image_uri.length})` : 'no-uri'
            }`,
        )
        .join(' | ');
      logger.info(
        `参考图 → Vidu type=11 · ${operation.op_type} · ${summary}`,
      );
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
    if (this.micOn) {
      this.upstreamSec += 1;
    }
    const stats = this.feeder?.stats();
    this.patch({
      metrics: {
        ...this.view.metrics,
        durationSec: this.duration(),
        upstreamSec: this.upstreamSec,
        fedSec: Math.round(stats?.fedSeconds ?? 0),
        underruns: stats?.underruns ?? 0,
        actions: this.actions,
        qwenEvents: this.qwenEvents,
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
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    this.feeder?.stop();
    this.feeder = null;

    try {
      this.vidu?.hangup(reason);
    } catch {
      // ignore
    }
    this.vidu?.close();
    this.vidu = null;

    this.qwen?.close();
    this.qwen = null;

    this.artc?.leave();
    this.artc = null;

    if (this.remoteNode) {
      this.remoteNode.onaudioprocess = null;
      this.remoteNode.disconnect();
      this.remoteNode = null;
    }
    if (this.remoteContext) {
      void this.remoteContext.close().catch(() => undefined);
      this.remoteContext = null;
    }

    this.micAnalyser = null;
    this.stopCameraStream();
    this.cameraOn = false;
    if (this.micStream) {
      this.micStream.getTracks().forEach((track) => track.stop());
      this.micStream = null;
    }
    if (this.micContext) {
      void this.micContext.close().catch(() => undefined);
      this.micContext = null;
    }
    this.video.pause();
    this.lastActivityAt = 0;
    this.patch({
      videoReady: false,
      micLevel: 0,
      cameraOn: false,
      cameraStream: null,
    });
  }

  private duration(): number {
    if (!this.startedAt) {
      return 0;
    }
    return Math.max(0, Math.floor((Date.now() - this.startedAt) / 1000));
  }

  private buildMetrics(): S2SMetrics & {
    fedSeconds: number;
    upstreamSeconds: number;
  } {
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
            ...(this.reconnectAttemptDetails.length > 0
              ? { reconnectAttemptDetails: this.reconnectAttemptDetails }
              : {}),
          };
    return {
      ...this.view.metrics,
      ...disconnectMetrics,
      durationSec: this.duration(),
      upstreamSec: this.upstreamSec,
      fedSec: Math.round(stats?.fedSeconds ?? this.view.metrics.fedSec),
      upstreamSeconds: this.upstreamSec,
      fedSeconds: Math.round(stats?.fedSeconds ?? this.view.metrics.fedSec),
      underruns: stats?.underruns ?? this.view.metrics.underruns,
      actions: this.actions,
      qwenEvents: this.qwenEvents,
    };
  }

  private snapshotTranscript(): { role: S2SChatRole; text: string; at: string }[] {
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

  private upsertDraft(role: 'user' | 'assistant', text: string): void {
    const at = new Date().toISOString();
    const draftId = this.draftIds[role];
    if (draftId) {
      this.patch({
        messages: this.view.messages.map((message) =>
          message.id === draftId ? { ...message, text, at } : message,
        ),
      });
      return;
    }
    const id = `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.draftIds[role] = id;
    this.patch({
      messages: [
        ...this.view.messages.slice(-300),
        { id, role, text, at, pending: true },
      ],
    });
  }

  private finalizeDraft(role: 'user' | 'assistant', text: string): void {
    const at = new Date().toISOString();
    const draftId = this.draftIds[role];
    this.draftIds[role] = '';
    const clean = text.trim();
    if (!clean) {
      if (draftId) {
        this.patch({
          messages: this.view.messages.filter((message) => message.id !== draftId),
        });
      }
      return;
    }
    if (draftId) {
      this.patch({
        messages: this.view.messages.map((message) =>
          message.id === draftId
            ? { ...message, text: clean, at, pending: false }
            : message,
        ),
      });
      return;
    }
    this.patch({
      messages: [
        ...this.view.messages.slice(-300),
        {
          id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role,
          text: clean,
          at,
        },
      ],
    });
  }

  private describeError(error: unknown): string {
    if (error instanceof DOMException) {
      if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
        return '浏览器未授权麦克风。请在地址栏左侧允许麦克风，或在新标签页打开本应用。';
      }
      if (error.name === 'NotFoundError') {
        return '没有检测到麦克风设备。';
      }
    }
    if (error instanceof Error && error.message) {
      return error.message;
    }
    return getApiErrorMessage(error, '会话启动失败');
  }
}
