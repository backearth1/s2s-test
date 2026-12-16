/* 前后端共享的类型写在这里 */

export const S2S_AVAILABLE_ENGINES = ['qwen'] as const;
export type S2SAvailableEngine = (typeof S2S_AVAILABLE_ENGINES)[number];

export const S2S_ENGINE_CATALOG = [
  {
    id: 'qwen',
    name: 'Qwen-Omni Realtime',
    vendor: '阿里云百炼',
    available: true,
    note: 'WebRTC 直连，语音理解与生成一体',
  },
  {
    id: 'doubao',
    name: 'Doubao 全双工',
    vendor: '火山引擎',
    available: false,
    note: '需要常驻 WebSocket 桥接，当前环境不可用',
  },
  {
    id: 'gpt',
    name: 'GPT Live',
    vendor: 'OpenAI 兼容网关',
    available: false,
    note: '需要常驻 WebSocket 桥接，当前环境不可用',
  },
] as const;

export type S2SEngineId = (typeof S2S_ENGINE_CATALOG)[number]['id'];

export const S2S_SESSION_STATUSES = ['creating', 'live', 'ended', 'failed'] as const;
export type S2SSessionStatus = (typeof S2S_SESSION_STATUSES)[number];

export const isS2SSessionStatus = (value: string): value is S2SSessionStatus =>
  (S2S_SESSION_STATUSES as readonly string[]).includes(value);

export const S2S_SESSION_STATUS_LABELS: Record<S2SSessionStatus, string> = {
  creating: '创建中',
  live: '进行中',
  ended: '已结束',
  failed: '失败',
};

export const S2S_TRANSCRIPT_ROLES = ['user', 'assistant', 'system'] as const;
export type S2STranscriptRole = (typeof S2S_TRANSCRIPT_ROLES)[number];

export interface S2STranscriptItem {
  role: S2STranscriptRole;
  text: string;
  at: string;
}

export interface S2SSessionMetrics {
  fedSeconds?: number;
  upstreamSeconds?: number;
  underruns?: number;
  actions?: number;
  qwenEvents?: number;
  artcVideoWidth?: number;
  artcVideoHeight?: number;
}

export const QWEN_REGIONS = ['cn-beijing', 'ap-southeast-1'] as const;
export type QwenRegion = (typeof QWEN_REGIONS)[number];

export const QWEN_SITES = ['qwencloud', 'aliyun'] as const;
export type QwenSite = (typeof QWEN_SITES)[number];

export const QWEN_SITE_LABELS: Record<QwenSite, string> = {
  qwencloud: 'QwenCloud 国际站（无需业务空间）',
  aliyun: '阿里云百炼（需业务空间 ID）',
};

export const QWEN_MODELS = [
  'qwen3.8-omni-flash-realtime',
  'qwen3.5-omni-plus-realtime',
  'qwen3.5-omni-flash-realtime',
  'qwen3-omni-flash-realtime',
  'qwen-omni-turbo-realtime',
] as const;

export const QWEN_VOICE_SUGGESTIONS = ['Tina', 'Ethan', 'Serena', 'Chelsie', 'Cherry'] as const;

export interface S2SConfigView {
  viduApiKeySet: boolean;
  qwenSite: string;
  viduHost: string;
  viduModel: string;
  avatarId: string;
  avatarLabel: string;
  qwenApiKeySet: boolean;
  qwenWorkspace: string;
  qwenRegion: string;
  qwenModel: string;
  qwenVoice: string;
  qwenTemperature: number;
  persona: string;
  actionEnabled: boolean;
  actionMaxPerReply: number;
  idleEnabled: boolean;
  idleIntervalSec: number;
  jitterMs: number;
  ready: {
    vidu: boolean;
    qwen: boolean;
    avatar: boolean;
  };
  updatedAt: string;
}

export interface UpdateS2SConfigRequest {
  viduApiKey?: string;
  clearViduApiKey?: boolean;
  viduHost?: string;
  viduModel?: string;
  avatarId?: string;
  avatarLabel?: string;
  qwenApiKey?: string;
  clearQwenApiKey?: boolean;
  qwenSite?: 'qwencloud' | 'aliyun';
  qwenWorkspace?: string;
  qwenRegion?: string;
  qwenModel?: string;
  qwenVoice?: string;
  qwenTemperature?: number;
  persona?: string;
  actionEnabled?: boolean;
  actionMaxPerReply?: number;
  idleEnabled?: boolean;
  idleIntervalSec?: number;
  jitterMs?: number;
}

export const S2S_TEST_TARGETS = ['vidu', 'qwen'] as const;
export type S2STestTarget = (typeof S2S_TEST_TARGETS)[number];

export interface S2STestRequest {
  target: S2STestTarget;
}

export interface S2STestResult {
  ok: boolean;
  message: string;
  detail: string;
  latencyMs: number;
}

export interface S2SAvatar {
  id: string;
  name: string;
  coverUrl: string;
  status: string;
}

export interface S2SAvatarListResponse {
  items: S2SAvatar[];
}

export interface ViduSessionRtc {
  provider: string;
  appId: string;
  channelId: string;
  userId: string;
  renderUid: string;
  token: string;
  expireAt: string;
}

export interface ViduSessionCredentials {
  liveId: string;
  wsUrl: string;
  clientSecret: string;
  rtc: ViduSessionRtc;
}

export interface QwenToolFunctionDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface QwenToolDefinition {
  type: 'function';
  function: QwenToolFunctionDefinition;
}

export interface QwenRealtimeConfig {
  model: string;
  voice: string;
  instructions: string;
  tools: QwenToolDefinition[];
  turnDetection: {
    type: 'server_vad';
    threshold: number;
    silenceDurationMs: number;
  };
  inputAudioTranscription: {
    model: string;
  };
  temperature: number;
}

export interface CreateS2SSessionRequest {
  engine: 'qwen';
  avatarId?: string;
  avatarLabel?: string;
  voice?: string;
  persona?: string;
}

export interface CreateS2SSessionResponse {
  sessionId: string;
  liveId: string;
  vidu: ViduSessionCredentials;
  qwen: QwenRealtimeConfig;
}

export interface QwenSdpRequest {
  sdp: string;
}

export interface QwenSdpResponse {
  sdp: string;
}

export interface UpdateS2SSessionRequest {
  transcript?: S2STranscriptItem[];
  metrics?: S2SSessionMetrics;
  actionCount?: number;
  durationSec?: number;
  error?: string;
  status?: 'live' | 'ended' | 'failed';
}

export interface S2SSessionSummary {
  id: string;
  engine: string;
  liveId: string;
  avatarLabel: string;
  voice: string;
  status: S2SSessionStatus;
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  messageCount: number;
  actionCount: number;
  fedSeconds: number;
  error: string;
}

export interface S2SSessionListResponse {
  items: S2SSessionSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface S2SSessionDetail extends S2SSessionSummary {
  transcript: S2STranscriptItem[];
  metrics: S2SSessionMetrics;
}
