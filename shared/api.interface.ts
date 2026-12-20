/* 前后端共享的类型写在这里 */

export const S2S_AVAILABLE_ENGINES = ['qwen', 'llm-tts'] as const;
export type S2SAvailableEngine = (typeof S2S_AVAILABLE_ENGINES)[number];

export const S2S_VIDU_MODELS = ['vidu-s2', 'vidu-s3'] as const;
export type S2SViduModel = (typeof S2S_VIDU_MODELS)[number];
export const isS2SViduModel = (value: string): value is S2SViduModel =>
  (S2S_VIDU_MODELS as readonly string[]).includes(value);
export const S2S_VIDU_MODEL_LABELS: Record<S2SViduModel, string> = {
  'vidu-s2': 'S2',
  'vidu-s3': 'S3',
};
export function parseS2SViduModel(value?: string): S2SViduModel | null {
  const trimmed = (value ?? '').trim();
  return isS2SViduModel(trimmed) ? trimmed : null;
}

export const S2S_DEFAULT_INTENT_ACTION_ENABLED = true;
export const S2S_DEFAULT_INTENT_ACTION_DESCRIPTION =
  '让数字人做出与当前回复语义一致的上半身动作或表情。每次回复都评估；' +
  '回复适合问候、强调、邀请、思考、惊喜、安慰、指向、比心、挥手、点头、歪头、摊手、鼓掌等动作时必须调用。' +
  '参数使用与回复相同的语言。禁止用语音描述替代调用；用户要求动作时必须先调用。';

export const S2S_IDLE_MOTION_DEFAULT_ENABLED = true;
export const S2S_IDLE_MOTION_INTERVAL_MIN = 5;
export const S2S_IDLE_MOTION_INTERVAL_MAX = 60;
export const S2S_IDLE_MOTION_INTERVAL_DEFAULT = 10;
export const S2S_IDLE_MOTION_REST_MIN = 1;
export const S2S_IDLE_MOTION_REST_MAX = 60;
export const S2S_IDLE_MOTION_REST_DEFAULT = 5;
export const S2S_IDLE_MOTION_SOURCES = [
  'default',
  'custom',
  'mixed',
] as const;
export type S2SIdleMotionSource = (typeof S2S_IDLE_MOTION_SOURCES)[number];
export const isS2SIdleMotionSource = (
  value: string,
): value is S2SIdleMotionSource =>
  (S2S_IDLE_MOTION_SOURCES as readonly string[]).includes(value);
export const S2S_IDLE_MOTION_SOURCE_LABELS: Record<S2SIdleMotionSource, string> = {
  default: '平台默认动作库',
  custom: '仅使用人设动作清单',
  mixed: '人设清单 + 平台默认混合',
};
export const S2S_IDLE_MOTION_SOURCE_DEFAULT: S2SIdleMotionSource = 'custom';

export const S2S_REFERENCE_KINDS = [
  'garment',
  'object',
  'background',
] as const;
export type S2SReferenceKind = (typeof S2S_REFERENCE_KINDS)[number];
export const isS2SReferenceKind = (
  value: string,
): value is S2SReferenceKind =>
  (S2S_REFERENCE_KINDS as readonly string[]).includes(value);
export const S2S_REFERENCE_KIND_LABELS: Record<S2SReferenceKind, string> = {
  garment: '衣服',
  object: '手持物品',
  background: '背景',
};
export const S2S_REFERENCE_DEFAULT_USER_TEXT: Record<
  S2SReferenceKind,
  string
> = {
  garment: '换上参考图中的服装',
  object: '拿起并展示参考图中的物品',
  background: '把背景换成参考图中的背景',
};

export const S2S_ENGINE_CATALOG = [
  {
    id: 'qwen',
    name: 'Qwen-Omni Realtime',
    vendor: '阿里云百炼',
    available: true,
    note: 'WebRTC 直连，语音理解与生成一体',
  },
  {
    id: 'llm-tts',
    name: 'LLM + MiniMax TTS',
    vendor: 'Abliteration + MiniMax',
    available: true,
    note: '文字对话，经 MiniMax 合成语音驱动数字人',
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

export const S2S_RECONNECT_ATTEMPT_OUTCOMES = [
  'conn_init_ack',
  'conn_init_rejected',
  'conn_init_timeout',
  'conn_init_closed',
  'connect_error',
  'connect_close',
  'connect_timeout',
  'cancelled',
] as const;
export type S2SReconnectAttemptOutcome =
  (typeof S2S_RECONNECT_ATTEMPT_OUTCOMES)[number];
export const isS2SReconnectAttemptOutcome = (
  value: string,
): value is S2SReconnectAttemptOutcome =>
  (S2S_RECONNECT_ATTEMPT_OUTCOMES as readonly string[]).includes(value);

export interface S2SReconnectAttemptDiagnostic {
  attempt: number;
  startedAt: string;
  elapsedMs: number;
  outcome: S2SReconnectAttemptOutcome;
  openElapsedMs?: number;
  closeCode?: number;
  closeReason?: string;
  wasClean?: boolean;
  readyState?: number;
  ackCode?: string;
  online?: boolean;
  visibility?: string;
}

export interface S2SSessionMetrics {
  fedSeconds?: number;
  upstreamSeconds?: number;
  underruns?: number;
  actions?: number;
  qwenEvents?: number;
  artcVideoWidth?: number;
  artcVideoHeight?: number;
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

export interface QwenSystemVoice {
  id: string;
  label: string;
  gender: '女声' | '男声';
  style: string;
}

export const QWEN_SYSTEM_VOICES: ReadonlyArray<QwenSystemVoice> = [
  { id: 'Tina', label: '甜甜', gender: '女声', style: '甜美温暖' },
  { id: 'Cindy', label: '林欣宜', gender: '女声', style: '台湾嗲嗲小姐姐' },
  { id: 'Liora Mira', label: '清欢', gender: '女声', style: '温柔烟火气' },
  { id: 'Sunnybobi', label: '知芝', gender: '女声', style: '大大咧咧邻家姑娘' },
  { id: 'Raymond', label: '林川野', gender: '男声', style: '清亮宅男' },
  { id: 'Ethan', label: '晨煦', gender: '男声', style: '阳光温暖活力' },
  { id: 'Katerina', label: '卡捷琳娜', gender: '女声', style: '御姐音色' },
  { id: 'Ryan', label: '甜茶', gender: '男声', style: '节奏戏感强' },
  { id: 'Mia', label: '舒然', gender: '女声', style: '细腻治愈生活艺术家' },
  { id: 'Theo Calm', label: '予安', gender: '男声', style: '静默疗愈' },
  { id: 'Serena', label: '苏瑶', gender: '女声', style: '温柔小姐姐' },
  { id: 'Harvey', label: '厚', gender: '男声', style: '低沉温和' },
  { id: 'Maia', label: '四月', gender: '女声', style: '知性温柔' },
  { id: 'Evan', label: '江晨', gender: '男声', style: '男大学生年下感' },
  { id: 'Qiao', label: '小乔妹', gender: '女声', style: '表面甜妹个性十足' },
  { id: 'Momo', label: '茉兔', gender: '女声', style: '撒娇搞怪' },
  { id: 'Wil', label: '伟伦', gender: '男声', style: '港台腔小哥哥' },
  { id: 'Angel', label: '台普-安琪', gender: '女声', style: '带台式口音超甜' },
  { id: 'Li Cassian', label: '东厂-李公公', gender: '男声', style: '三分留白七分察言观色' },
  { id: 'Joyner', label: '阿逗', gender: '男声', style: '搞笑夸张接地气' },
  { id: 'Gold', label: '金爷', gender: '男声', style: '西海岸说唱嗓' },
  { id: 'Jennifer', label: '詹妮弗', gender: '女声', style: '电影质感美语' },
  { id: 'Aiden', label: '艾登', gender: '男声', style: '美语大男孩' },
  { id: 'Mione', label: '敏儿', gender: '女声', style: '成熟知性英国邻家妹妹' },
  { id: 'Sohee', label: '素熙', gender: '女声', style: '温柔开朗韩国欧尼' },
  { id: 'Eliška', label: '艾莉卡', gender: '女声', style: '中欧匠心温度' },
  { id: 'Alek', label: '阿列克', gender: '男声', style: '冷中带暖' },
  { id: 'Arda', label: '阿尔达', gender: '男声', style: '干净利落温润' },
  { id: 'Dolce', label: '多尔切', gender: '男声', style: '慵懒意大利大叔' },
  { id: 'Lenn', label: '莱恩', gender: '男声', style: '理性叛逆德国青年' },
  { id: 'Ono Anna', label: '小野杏', gender: '女声', style: '鬼灵精怪青梅竹马' },
  { id: 'Sonrisa', label: '索尼莎', gender: '女声', style: '热情开朗拉美大姐' },
  { id: 'Bodega', label: '博德加', gender: '男声', style: '热情西班牙大叔' },
  { id: 'Andre', label: '安德雷', gender: '男声', style: '磁性自然沉稳' },
  { id: 'Radio Gol', label: '拉迪奥·戈尔', gender: '男声', style: '足球诗人解说' },
  { id: 'Rizky', label: '阿力', gender: '男声', style: '印尼青年声线' },
  { id: 'Roya', label: '萝雅', gender: '女声', style: '热爱运动自由女孩' },
  { id: 'Hana', label: '阿幸', gender: '女声', style: '爱狗狗越南成熟姐姐' },
  { id: 'Jakub', label: '雅克', gender: '男声', style: '波兰文艺青年' },
  { id: 'Griet', label: '海娜', gender: '女声', style: '荷兰成熟文艺女性' },
  { id: 'Marina', label: '玛丽娜', gender: '女声', style: '多元文化城市长大' },
  { id: 'Siiri', label: '西芮', gender: '女声', style: '内敛温柔语速舒缓' },
  { id: 'Ingrid', label: '林恩', gender: '女声', style: '挪威乡村姑娘' },
  { id: 'Sigga', label: '海娜', gender: '女声', style: '冰岛小镇知性女青年' },
  { id: 'Bea', label: '雅娜', gender: '女声', style: '菲律宾甜甜小姐姐' },
  { id: 'Chloe', label: '思怡', gender: '女声', style: '马来西亚白领女生' },
  { id: 'Emilien', label: '埃米尔安', gender: '男声', style: '浪漫法国大哥哥' },
];

export const QWEN_NON_REALTIME_VOICES: ReadonlyArray<QwenSystemVoice> = [
  { id: 'Sunny', label: '四川-晴儿', gender: '女声', style: '甜到心里的川妹子' },
  { id: 'Dylan', label: '北京-晓东', gender: '男声', style: '北京胡同少年' },
  { id: 'Eric', label: '四川-程川', gender: '男声', style: '跳脱市井成都男子' },
  { id: 'Peter', label: '天津-李彼得', gender: '男声', style: '天津相声捧哏' },
  { id: 'Joseph Chen', label: '阿樸伯', gender: '男声', style: '南洋老华侨' },
  { id: 'Marcus', label: '陕西-秦川', gender: '男声', style: '老陕味道' },
  { id: 'Li', label: '南京-老李', gender: '男声', style: '南京话伯伯' },
  { id: 'Rocky', label: '粤语-阿强', gender: '男声', style: '幽默风趣在线陪聊' },
  { id: 'Kiki', label: '粤语-阿清', gender: '女声', style: '甜美港妹闺蜜' },
];

export function qwenRealtimeVoiceRejection(voiceId: string): string {
  const voice = QWEN_NON_REALTIME_VOICES.find((item) => item.id === voiceId);
  if (!voice) {
    return '';
  }
  return `音色「${voice.label}」（${voice.id}）仅支持非实时语音合成，当前实时语音会话不支持，请改选其他音色`;
}

export const S2S_VOICE_SOURCES = ['system', 'cloned'] as const;
export type S2SVoiceSource = (typeof S2S_VOICE_SOURCES)[number];

export interface S2SVoice {
  id: string;
  label: string;
  source: S2SVoiceSource;
  gender: '女声' | '男声' | '';
  style: string;
  targetModel?: string;
  createdAt?: string;
}

export interface S2SVoiceListResponse {
  items: S2SVoice[];
  clonedError: string;
}

export interface CloneS2SVoiceRequest {
  preferredName: string;
  audioUrl?: string;
  bucketId?: string;
  filePath?: string;
}

export interface CloneS2SVoiceResponse {
  voice: S2SVoice;
}

export interface S2SConfigView {
  viduApiKeySet: boolean;
  viduApiKeyOwn: boolean;
  qwenSite: string;
  viduHost: string;
  avatarId: string;
  avatarLabel: string;
  qwenApiKeySet: boolean;
  qwenApiKeyOwn: boolean;
  llmApiKeySet: boolean;
  llmApiKeyOwn: boolean;
  llmBaseUrl: string;
  llmModel: string;
  minimaxApiKeySet: boolean;
  minimaxApiKeyOwn: boolean;
  minimaxBaseUrl: string;
  minimaxTtsModel: string;
  qwenWorkspace: string;
  qwenRegion: string;
  qwenModel: string;
  qwenVoice: string;
  qwenTemperature: number;
  persona: string;
  actionEnabled: boolean;
  actionMaxPerReply: number;
  idleMotionEnabled: boolean;
  idleMotionSource: S2SIdleMotionSource;
  idleMotionInterval: number;
  idleMotionRestAfter: number;
  jitterMs: number;
  ready: {
    vidu: boolean;
    qwen: boolean;
    llm: boolean;
    tts: boolean;
    avatar: boolean;
  };
  updatedAt: string;
}

export interface UpdateS2SConfigRequest {
  viduApiKey?: string;
  clearViduApiKey?: boolean;
  viduHost?: string;
  avatarId?: string;
  avatarLabel?: string;
  qwenApiKey?: string;
  clearQwenApiKey?: boolean;
  llmApiKey?: string;
  clearLlmApiKey?: boolean;
  llmBaseUrl?: string;
  llmModel?: string;
  minimaxApiKey?: string;
  clearMinimaxApiKey?: boolean;
  minimaxBaseUrl?: string;
  minimaxTtsModel?: string;
  qwenSite?: 'qwencloud' | 'aliyun';
  qwenWorkspace?: string;
  qwenRegion?: string;
  qwenModel?: string;
  qwenVoice?: string;
  qwenTemperature?: number;
  persona?: string;
  actionEnabled?: boolean;
  actionMaxPerReply?: number;
  idleMotionEnabled?: boolean;
  idleMotionSource?: S2SIdleMotionSource;
  idleMotionInterval?: number;
  idleMotionRestAfter?: number;
  jitterMs?: number;
}

export const S2S_TEST_TARGETS = ['vidu', 'qwen', 'llm', 'tts'] as const;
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

export interface S2SPersonaOfflineVideo {
  triggerCondition: string;
  bucketId: string;
  filePath: string;
  fileName: string;
  videoUrl?: string;
}

export interface S2SPersonaActionLibraryRule {
  triggerCondition: string;
  actionLibraryId: string;
}

export interface S2SPersonaReferenceRule {
  triggerCondition: string;
  kind: S2SReferenceKind;
  referenceImageIds: string[];
}

export interface S2SPersona {
  id: string;
  name: string;
  avatarId: string;
  avatarLabel: string;
  voice: string;
  minimaxVoiceId: string;
  idleMotions: string[];
  persona: string;
  intentActionEnabled: boolean;
  intentActionDescription: string;
  offlineVideos: S2SPersonaOfflineVideo[];
  actionLibraryRules: S2SPersonaActionLibraryRule[];
  referenceImageRules: S2SPersonaReferenceRule[];
  createdAt: string;
  updatedAt: string;
}

export interface S2SPersonaListResponse {
  items: S2SPersona[];
}

export interface CreateS2SPersonaRequest {
  name: string;
  avatarId: string;
  avatarLabel: string;
  voice: string;
  minimaxVoiceId?: string;
  idleMotions?: string[];
  persona: string;
  intentActionEnabled?: boolean;
  intentActionDescription?: string;
  offlineVideos?: S2SPersonaOfflineVideo[];
  actionLibraryRules?: S2SPersonaActionLibraryRule[];
  referenceImageRules?: S2SPersonaReferenceRule[];
}

export interface UpdateS2SPersonaRequest {
  name?: string;
  avatarId?: string;
  avatarLabel?: string;
  voice?: string;
  minimaxVoiceId?: string;
  idleMotions?: string[];
  persona?: string;
  intentActionEnabled?: boolean;
  intentActionDescription?: string;
  offlineVideos?: S2SPersonaOfflineVideo[];
  actionLibraryRules?: S2SPersonaActionLibraryRule[];
  referenceImageRules?: S2SPersonaReferenceRule[];
}

export interface DeleteS2SPersonaResponse {
  id: string;
}

export interface S2SActionLibrary {
  id: string;
  name: string;
  actionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface S2SActionLibraryListResponse {
  items: S2SActionLibrary[];
}

export interface CreateS2SActionLibraryRequest {
  name: string;
}

export interface UpdateS2SActionLibraryRequest {
  name: string;
}

export interface DeleteS2SActionLibraryResponse {
  id: string;
}

export const S2S_ACTION_EVALUATIONS = ['good', 'bad'] as const;
export type S2SActionEvaluation = (typeof S2S_ACTION_EVALUATIONS)[number];
export const isS2SActionEvaluation = (
  value: string,
): value is S2SActionEvaluation =>
  (S2S_ACTION_EVALUATIONS as readonly string[]).includes(value);
export const S2S_ACTION_EVALUATION_LABELS: Record<
  S2SActionEvaluation,
  string
> = {
  good: '好',
  bad: '不好',
};

export interface S2SAction {
  id: string;
  libraryId: string;
  content: string;
  evaluation: S2SActionEvaluation | null;
  evaluatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface S2SActionListResponse {
  items: S2SAction[];
}

export interface CreateS2SActionRequest {
  content: string;
}

export interface UpdateS2SActionRequest {
  content: string;
}

export interface UpdateS2SActionEvaluationRequest {
  evaluation: S2SActionEvaluation | null;
}

export interface DeleteS2SActionResponse {
  id: string;
}

export interface ImportS2SActionsRequest {
  items: string[];
}

export interface ImportS2SActionsResponse {
  imported: number;
  skipped: number;
  items: S2SAction[];
}

export interface S2SReferenceAsset {
  id: string;
  kind: S2SReferenceKind;
  fileName: string;
  sizeBytes: number;
  userText: string;
  previewUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface S2SReferenceAssetListResponse {
  items: S2SReferenceAsset[];
}

export interface CreateS2SReferenceAssetRequest {
  kind: S2SReferenceKind;
  fileName: string;
  bucketId: string;
  filePath: string;
  sizeBytes: number;
  userText?: string;
}

export interface DeleteS2SReferenceAssetResponse {
  id: string;
}

export interface S2SReferenceAssetDataResponse {
  dataUri: string;
}

export interface CreateAvatarLiveRequest {
  avatarId: string;
  viduModel: S2SViduModel;
}

export interface CreateAvatarLiveResponse {
  liveId: string;
  vidu: ViduSessionCredentials;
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

export interface QwenVideoConfig {
  input?: {
    representationCompact?: 'none' | 'normal';
  };
}

export interface S2SLlmConfig {
  model: string;
  instructions: string;
  tools: QwenToolDefinition[];
  temperature: number;
}

export interface S2STtsConfig {
  model: string;
  voiceId: string;
  sampleRate: number;
}

export interface QwenRealtimeConfig {
  model: string;
  voice: string;
  instructions: string;
  tools: QwenToolDefinition[];
  video?: QwenVideoConfig;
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

export interface S2SOfflineVideoConfig {
  triggerCondition: string;
  videoUrl: string;
}

export interface S2SActionLibraryRuleConfig {
  triggerCondition: string;
  libraryId: string;
  libraryName: string;
  actions: string[];
}

export interface S2SReferenceImageCandidate {
  imageId: string;
  fileName: string;
  sizeBytes: number;
  userText: string;
}

export interface S2SReferenceImageRuleConfig {
  triggerCondition: string;
  kind: S2SReferenceKind;
  images: S2SReferenceImageCandidate[];
}

export interface CreateS2SSessionRequest {
  engine: S2SAvailableEngine;
  personaId: string;
  viduModel: S2SViduModel;
}

export interface CreateS2SSessionResponse {
  sessionId: string;
  liveId: string;
  engine: S2SAvailableEngine;
  vidu: ViduSessionCredentials;
  qwen?: QwenRealtimeConfig;
  llm?: S2SLlmConfig;
  tts?: S2STtsConfig;
  offlineVideos: S2SOfflineVideoConfig[];
  actionLibraryRules: S2SActionLibraryRuleConfig[];
  referenceImageRules: S2SReferenceImageRuleConfig[];
}

export interface S2SLlmToolFunction {
  name: string;
  arguments: string;
}

export interface S2SLlmToolCall {
  id: string;
  type: 'function';
  function: S2SLlmToolFunction;
}

export interface S2SLlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content?: string;
  tool_calls?: S2SLlmToolCall[];
  tool_call_id?: string;
}

export const S2S_LLM_TOOL_CHOICES = ['auto', 'required'] as const;
export type S2SLlmToolChoice = (typeof S2S_LLM_TOOL_CHOICES)[number];

export interface S2SLlmChatRequest {
  messages: S2SLlmMessage[];
  tools?: QwenToolDefinition[];
  temperature?: number;
  toolChoice?: S2SLlmToolChoice;
}

export interface S2SLlmChatResponse {
  message: {
    role: 'assistant';
    content: string;
    toolCalls: S2SLlmToolCall[];
  };
  finishReason: string;
  reasoningTokens?: number;
}

export interface S2STtsSynthesizeRequest {
  text: string;
  voiceId: string;
}

export interface S2STtsSynthesizeResponse {
  audioBase64: string;
  sampleRate: number;
  format: 'pcm';
  durationMs: number;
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
