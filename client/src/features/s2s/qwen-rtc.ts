import type { QwenRealtimeConfig } from '@shared/api.interface';

export interface QwenEvent {
  type: string;
  [key: string]: unknown;
}

export interface QwenRtcHandlers {
  onEvent: (event: QwenEvent) => void;
  onRemoteAudio: (stream: MediaStream) => void;
  onState: (state: 'connecting' | 'connected' | 'error', detail?: string) => void;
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

export class QwenRtcClient {
  private pc: RTCPeerConnection | null = null;
  private channels: RTCDataChannel[] = [];
  private eventChannel: RTCDataChannel | null = null;
  private cameraSender: RTCRtpSender | null = null;
  private placeholderTrack: MediaStreamTrack | null = null;
  private config: QwenRealtimeConfig | null = null;
  private updateSent = false;
  private sessionUpdated = false;
  private sessionWaiters: Array<() => void> = [];
  private closed = false;

  constructor(private readonly handlers: QwenRtcHandlers) {}

  async connect(
    micStream: MediaStream,
    exchangeSdp: (offerSdp: string) => Promise<string>,
    config: QwenRealtimeConfig,
  ): Promise<void> {
    this.config = config;
    this.handlers.onState('connecting');
    const pc = new RTCPeerConnection();
    this.pc = pc;

    const audioTrack = micStream.getAudioTracks()[0];
    if (!audioTrack) {
      throw new Error('麦克风没有可用音轨');
    }
    pc.addTrack(audioTrack, micStream);
    this.attachVideoTransceiver(pc);

    const dc = pc.createDataChannel('oai-events');
    this.wireChannel(dc);

    pc.ondatachannel = (event) => {
      this.wireChannel(event.channel);
    };

    pc.ontrack = (event) => {
      if (event.track.kind !== 'audio') {
        return;
      }
      const stream = event.streams[0] ?? new MediaStream([event.track]);
      this.handlers.onRemoteAudio(stream);
    };

    pc.onconnectionstatechange = () => {
      if (this.closed) {
        return;
      }
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        this.handlers.onState('error', `Qwen 连接状态：${pc.connectionState}`);
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIce(pc);
    const localSdp = pc.localDescription?.sdp ?? '';
    if (!localSdp) {
      throw new Error('本地 SDP 为空');
    }
    const answer = await exchangeSdp(localSdp);
    await pc.setRemoteDescription({ type: 'answer', sdp: answer });

    await this.waitForChannel(8000);
    this.sendSessionUpdate();
    await this.releasePlaceholderTrack();
    this.handlers.onState('connected');
  }

  async setCameraTrack(track: MediaStreamTrack | null): Promise<boolean> {
    if (!this.cameraSender || this.closed) {
      return false;
    }
    if (track) {
      await this.waitForSessionUpdated();
    }
    if (!this.cameraSender || this.closed) {
      return false;
    }
    await this.cameraSender.replaceTrack(track);
    return true;
  }

  sendJson(payload: Record<string, unknown>): boolean {
    const channel = this.pickChannel();
    if (!channel) {
      return false;
    }
    channel.send(JSON.stringify(payload));
    return true;
  }

  close(): void {
    this.closed = true;
    const waiters = this.sessionWaiters.splice(0);
    waiters.forEach((resolve) => resolve());
    this.placeholderTrack?.stop();
    this.placeholderTrack = null;
    this.cameraSender = null;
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
  }

  private wireChannel(channel: RTCDataChannel): void {
    this.channels.push(channel);
    if (channel.label === 'txt') {
      this.eventChannel = channel;
    }
    channel.onopen = () => {
      if (channel.label === 'txt') {
        window.setTimeout(() => this.sendSessionUpdate(), 500);
      }
    };
    channel.onmessage = (event) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(String(event.data)) as unknown;
      } catch {
        return;
      }
      if (!isRecord(parsed)) {
        return;
      }
      if (channel === this.eventChannel) {
        this.sendSessionUpdate();
      }
      if (parsed.type === 'session.updated') {
        this.markSessionUpdated();
      }
      this.handlers.onEvent(parsed as QwenEvent);
    };
  }

  private attachVideoTransceiver(pc: RTCPeerConnection): void {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const stream = canvas.captureStream(1);
    const track = stream.getVideoTracks()[0];
    if (!track) {
      this.cameraSender = pc.addTransceiver('video', {
        direction: 'sendonly',
      }).sender;
      return;
    }
    track.enabled = false;
    this.placeholderTrack = track;
    this.cameraSender = pc.addTransceiver(track, {
      direction: 'sendonly',
      streams: [stream],
    }).sender;
  }

  private async releasePlaceholderTrack(): Promise<void> {
    if (this.cameraSender) {
      await this.cameraSender.replaceTrack(null).catch(() => undefined);
    }
    this.placeholderTrack?.stop();
    this.placeholderTrack = null;
  }

  private pickChannel(): RTCDataChannel | null {
    if (this.eventChannel?.readyState === 'open') {
      return this.eventChannel;
    }
    return this.channels.find((item) => item.readyState === 'open') ?? null;
  }

  private markSessionUpdated(): void {
    this.sessionUpdated = true;
    const waiters = this.sessionWaiters.splice(0);
    waiters.forEach((resolve) => resolve());
  }

  private waitForSessionUpdated(timeoutMs = 3000): Promise<void> {
    if (this.sessionUpdated || this.closed) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        this.sessionUpdated = true;
        this.sessionWaiters = this.sessionWaiters.filter((item) => item !== finish);
        resolve();
      }, timeoutMs);
      const finish = (): void => {
        window.clearTimeout(timer);
        resolve();
      };
      this.sessionWaiters.push(finish);
    });
  }

  private waitForChannel(timeoutMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = window.setInterval(() => {
        if (this.eventChannel?.readyState === 'open') {
          window.clearInterval(timer);
          resolve();
          return;
        }
        if (Date.now() - started > timeoutMs) {
          window.clearInterval(timer);
          reject(new Error('Qwen 事件通道未建立'));
        }
      }, 120);
    });
  }

  private sendSessionUpdate(): void {
    if (this.updateSent || !this.config) {
      return;
    }
    const channel = this.eventChannel;
    if (!channel || channel.readyState !== 'open') {
      return;
    }
    const config = this.config;
    const payload = {
      type: 'session.update',
      event_id: 'su1',
      session: {
        modalities: ['text', 'audio'],
        voice: config.voice,
        input_audio_format: 'pcm',
        output_audio_format: 'pcm',
        instructions: config.instructions,
        turn_detection: {
          type: config.turnDetection.type,
          threshold: config.turnDetection.threshold,
          silence_duration_ms: config.turnDetection.silenceDurationMs,
        },
        input_audio_transcription: {
          model: config.inputAudioTranscription.model,
        },
        temperature: config.temperature,
        ...(config.video?.input?.representationCompact
          ? {
              video: {
                input: {
                  representation_compact:
                    config.video.input.representationCompact,
                },
              },
            }
          : {}),
        ...(config.tools.length > 0 ? { tools: config.tools } : {}),
      },
    };
    channel.send(JSON.stringify(payload));
    this.updateSent = true;
  }
}
