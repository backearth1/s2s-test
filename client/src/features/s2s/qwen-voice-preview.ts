import { qwenRealtimeVoiceRejection } from '@shared/api.interface';

export type VoicePreviewState = 'connecting' | 'playing' | 'done' | 'error';

export interface VoicePreviewHandlers {
  onState: (state: VoicePreviewState, detail?: string) => void;
}

interface QwenPreviewEvent {
  type: string;
  [key: string]: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function waitForIce(pc: RTCPeerConnection, timeoutMs = 3000): Promise<void> {
  if (pc.iceGatheringState === 'complete') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const finish = (): void => {
      window.clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', onChange);
      resolve();
    };
    const onChange = (): void => {
      if (pc.iceGatheringState === 'complete') {
        finish();
      }
    };
    const timer = window.setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onChange);
  });
}

export const DEFAULT_PREVIEW_TEXT = '你好，我是小夏，很高兴见到你。';

export class QwenVoicePreview {
  private pc: RTCPeerConnection | null = null;
  private channels: RTCDataChannel[] = [];
  private eventChannel: RTCDataChannel | null = null;
  private audio: HTMLAudioElement | null = null;
  private stopped = false;
  private sessionCreated = false;
  private updateSent = false;
  private triggered = false;
  private closeTimer: number | null = null;
  private watchdogTimer: number | null = null;

  constructor(
    private readonly voice: string,
    private readonly previewText: string,
    private readonly handlers: VoicePreviewHandlers,
  ) {}

  async start(exchangeSdp: (offerSdp: string) => Promise<string>): Promise<void> {
    this.handlers.onState('connecting');
    const audio = new Audio();
    audio.autoplay = true;
    audio.setAttribute('playsinline', 'true');
    this.audio = audio;

    const pc = new RTCPeerConnection();
    this.pc = pc;
    pc.addTransceiver('audio', { direction: 'recvonly' });

    const clientChannel = pc.createDataChannel('oai-events');
    this.wireChannel(clientChannel);
    pc.ondatachannel = (event) => this.wireChannel(event.channel);

    pc.ontrack = (event) => {
      if (this.stopped || event.track.kind !== 'audio') {
        return;
      }
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      audio.srcObject = stream;
      audio.play().catch(() => {
        this.handlers.onState(
          'error',
          '浏览器阻止了试听播放，请再次点击试听',
        );
      });
    };

    pc.onconnectionstatechange = () => {
      if (this.stopped) {
        return;
      }
      if (
        pc.connectionState === 'failed' ||
        pc.connectionState === 'disconnected'
      ) {
        this.fail(`Qwen 试听连接状态：${pc.connectionState}`);
      }
    };

    this.watchdogTimer = window.setTimeout(() => {
      if (!this.triggered) {
        this.fail('Qwen 试听连接超时，请重试');
      }
    }, 25000);

    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIce(pc);
      const localSdp = pc.localDescription?.sdp ?? '';
      if (!localSdp) {
        throw new Error('本地 SDP 为空');
      }
      const answer = await exchangeSdp(localSdp);
      if (this.stopped) {
        return;
      }
      await pc.setRemoteDescription({ type: 'answer', sdp: answer });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.fail(message);
      throw error;
    }
  }

  stop(): void {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.closeTimer !== null) {
      window.clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
    for (const channel of this.channels) {
      try {
        channel.close();
      } catch {
        // ignore
      }
    }
    this.channels = [];
    this.eventChannel = null;
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }
    if (this.audio) {
      this.audio.pause();
      this.audio.srcObject = null;
      this.audio = null;
    }
  }

  private wireChannel(channel: RTCDataChannel): void {
    this.channels.push(channel);
    if (channel.label === 'txt') {
      this.eventChannel = channel;
    }
    channel.onopen = () => {
      if (channel.label === 'txt') {
        this.eventChannel = channel;
      }
    };
    channel.onmessage = (event) => {
      if (this.stopped) {
        return;
      }
      this.eventChannel = channel;
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(event.data)) as unknown;
      } catch {
        return;
      }
      if (!isRecord(parsed)) {
        return;
      }
      this.handleEvent(parsed as QwenPreviewEvent);
    };
  }

  private handleEvent(event: QwenPreviewEvent): void {
    if (event.type === 'session.created') {
      this.sessionCreated = true;
      this.sendUpdate();
      return;
    }
    if (event.type === 'session.updated') {
      this.triggerResponse();
      return;
    }
    if (event.type === 'error') {
      const error = isRecord(event.error) ? event.error : {};
      const message =
        typeof error.message === 'string'
          ? error.message
          : 'Qwen 试听返回错误';
      const voiceMatch = /Voice\s+'([^']+)'\s+is not supported/i.exec(message);
      this.fail((voiceMatch && qwenRealtimeVoiceRejection(voiceMatch[1])) || message);
      return;
    }
    if (event.type === 'response.done' && this.triggered) {
      this.handlers.onState('done');
      if (this.watchdogTimer !== null) {
        window.clearTimeout(this.watchdogTimer);
        this.watchdogTimer = null;
      }
      this.closeTimer = window.setTimeout(() => this.stop(), 1800);
    }
  }

  private sendUpdate(): void {
    if (this.updateSent || this.stopped) {
      return;
    }
    const channel = this.eventChannel;
    if (!channel || channel.readyState !== 'open') {
      return;
    }
    channel.send(
      JSON.stringify({
        type: 'session.update',
        event_id: `preview-su-${Date.now()}`,
        session: {
          modalities: ['text', 'audio'],
          voice: this.voice,
          instructions:
            '你是音色试听助手。只朗读用户给出的句子，不要添加回应、解释或额外内容。',
          input_audio_format: 'pcm',
          output_audio_format: 'pcm',
          turn_detection: null,
        },
      }),
    );
    this.updateSent = true;
  }

  private triggerResponse(): void {
    if (this.triggered || this.stopped) {
      return;
    }
    const channel = this.eventChannel;
    if (!channel || channel.readyState !== 'open') {
      return;
    }
    channel.send(
      JSON.stringify({
        type: 'conversation.item.create',
        event_id: `preview-item-${Date.now()}`,
        item: {
          type: 'message',
          role: 'user',
          content: [{ type: 'input_text', text: this.previewText }],
        },
      }),
    );
    channel.send(
      JSON.stringify({
        type: 'response.create',
        event_id: `preview-response-${Date.now()}`,
        response: {
          modalities: ['text', 'audio'],
          instructions: `只朗读这句话：${this.previewText}`,
        },
      }),
    );
    this.triggered = true;
    this.handlers.onState('playing');
  }

  private fail(message: string): void {
    if (this.stopped) {
      return;
    }
    this.handlers.onState('error', message);
    this.stop();
  }
}
