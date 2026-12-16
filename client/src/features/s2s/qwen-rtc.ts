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
  private config: QwenRealtimeConfig | null = null;
  private updateSent = false;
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
    this.handlers.onState('connected');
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
      this.handlers.onEvent(parsed as QwenEvent);
    };
  }

  private pickChannel(): RTCDataChannel | null {
    if (this.eventChannel?.readyState === 'open') {
      return this.eventChannel;
    }
    return this.channels.find((item) => item.readyState === 'open') ?? null;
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
        audio: {
          input: { format: { type: 'pcm', sample_rate: 16000 } },
          output: { format: { type: 'pcm', sample_rate: 24000 } },
        },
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
        ...(config.tools.length > 0 ? { tools: config.tools } : {}),
      },
    };
    channel.send(JSON.stringify(payload));
    this.updateSent = true;
  }
}
