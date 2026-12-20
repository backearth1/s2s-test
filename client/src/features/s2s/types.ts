import {
  S2S_REFERENCE_KINDS,
  type S2SReconnectAttemptDiagnostic,
  type S2SReferenceKind,
  type S2SViduModel,
} from '@shared/api.interface';

export { S2S_REFERENCE_KINDS };
export type { S2SReferenceKind };

export type S2SPhase =
  | 'idle'
  | 'starting'
  | 'live'
  | 'ending'
  | 'ended'
  | 'error';

export type S2SLinkKey =
  | 'vidu'
  | 'feed'
  | 'artc'
  | 'qwen'
  | 'llm'
  | 'tts'
  | 'mic';

export type S2SLinkStatus = 'pending' | 'connecting' | 'ok' | 'error';

export interface S2SReferenceImage {
  kind: S2SReferenceKind;
  imageId: string;
  imageUri: string;
  fileName: string;
  sizeBytes: number;
  userText: string;
}

export interface S2SLink {
  status: S2SLinkStatus;
  detail: string;
}

export type S2SChatRole = 'user' | 'assistant' | 'system';

export interface S2SChatMessage {
  id: string;
  role: S2SChatRole;
  text: string;
  at: string;
  pending?: boolean;
  tone?: 'action';
}

export interface S2SMetrics {
  durationSec: number;
  upstreamSec: number;
  fedSec: number;
  underruns: number;
  actions: number;
  qwenEvents: number;
  videoWidth: number;
  videoHeight: number;
  disconnectedAt?: string;
  disconnectCode?: number;
  disconnectReason?: string;
  disconnectWasClean?: boolean;
  disconnectOnline?: boolean;
  disconnectVisibility?: string;
  disconnectConnectedMs?: number;
  disconnectLastMessageAgoMs?: number;
  disconnectLastSendAgoMs?: number;
  reconnectAttempts?: number;
  reconnectResult?: 'recovered' | 'failed';
  reconnectAttemptDetails?: S2SReconnectAttemptDiagnostic[];
}

export interface S2SSessionView {
  phase: S2SPhase;
  sessionId: string;
  liveId: string;
  error: string;
  messages: S2SChatMessage[];
  links: Record<S2SLinkKey, S2SLink>;
  metrics: S2SMetrics;
  micOn: boolean;
  cameraOn: boolean;
  cameraStream: MediaStream | null;
  micLevel: number;
  speaking: boolean;
  userSpeaking: boolean;
  videoReady: boolean;
  avatarLabel: string;
  voice: string;
}

export interface S2SStartInput {
  engine: 'qwen' | 'llm-tts';
  personaId: string;
  avatarId: string;
  avatarLabel: string;
  voice: string;
  persona?: string;
  viduModel: S2SViduModel;
  jitterMs: number;
  actionEnabled: boolean;
  actionMaxPerReply: number;
}

const emptyLink = (): S2SLink => ({ status: 'pending', detail: '' });

export const createInitialView = (): S2SSessionView => ({
  phase: 'idle',
  sessionId: '',
  liveId: '',
  error: '',
  messages: [],
  links: {
    vidu: emptyLink(),
    feed: emptyLink(),
    artc: emptyLink(),
    qwen: emptyLink(),
    llm: emptyLink(),
    tts: emptyLink(),
    mic: emptyLink(),
  },
  metrics: {
    durationSec: 0,
    upstreamSec: 0,
    fedSec: 0,
    underruns: 0,
    actions: 0,
    qwenEvents: 0,
    videoWidth: 0,
    videoHeight: 0,
  },
  micOn: true,
  cameraOn: false,
  cameraStream: null,
  micLevel: 0,
  speaking: false,
  userSpeaking: false,
  videoReady: false,
  avatarLabel: '',
  voice: '',
});
