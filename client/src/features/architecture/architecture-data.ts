export interface ArchitectureInput {
  index: string;
  title: string;
  lines: string[];
}

export interface ArchitectureFcSpec {
  id: string;
  name: string;
  register: string;
  example: string;
  execution: string;
  viduTitle: string;
  viduLines: string[];
}

export interface ArchitectureMechanism {
  title: string;
  detail: string;
}

export interface ViduMessageType {
  type: string;
  label: string;
  detail: string;
}

export const ARCHITECTURE_TITLE = 'S2 + Omini 流程架构';

export const ARCHITECTURE_SUBTITLE =
  'Omini 的输入、输出、四类 function call，以及它们分别如何进入并控制 Vidu。';

export const ARCHITECTURE_INPUTS: ArchitectureInput[] = [
  {
    index: '①',
    title: '系统指令',
    lines: ['人设 persona + 行为规则', '+ 已注册 FC schema'],
  },
  {
    index: '②',
    title: '用户语音',
    lines: ['麦克风 → WebRTC 音频流'],
  },
  {
    index: '③',
    title: '可选视频',
    lines: ['摄像头帧 → WebRTC 视频轨', '默认关闭，会话中可开关'],
  },
  {
    index: '④',
    title: 'FC 工具结果',
    lines: ['function_call_output', '未播报时才 response.create'],
  },
];

export const ARCHITECTURE_FC_SPECS: ArchitectureFcSpec[] = [
  {
    id: 'perform-action',
    name: 'perform_action',
    register: '人设 intentActionEnabled=true、描述非空、全局 actionMaxPerReply>0',
    example: 'description="微笑挥手"',
    execution: '动作队列 → 等首帧 / 首句（8 秒兜底）',
    viduTitle: 'type=9 动作',
    viduLines: ['content="微笑挥手"', '数字人执行“微笑挥手”'],
  },
  {
    id: 'play-offline-video',
    name: 'play_offline_video',
    register: '人设 offlineVideos 非空',
    example: 'video_index=1',
    execution: '取视频 URL → 立即下发，清空待发动作',
    viduTitle: 'type=16 switch_avatar',
    viduLines: ['avatar_id +', 'switch_videos:[视频URL]'],
  },
  {
    id: 'trigger-action-library',
    name: 'trigger_action_library',
    register: '人设 actionLibraryRules 非空',
    example: 'rule_index=1 → 随机动作',
    execution: '随机选动作 → 动作队列 → 等首帧 / 首句',
    viduTitle: 'type=9 动作',
    viduLines: ['content="拿起桌上的水杯"', '数字人执行动作库动作'],
  },
  {
    id: 'trigger-reference-image',
    name: 'trigger_reference_image',
    register: '人设 referenceImageRules 非空',
    example: 'rule_index=1 → 随机背景图',
    execution: '随机选图 → data URI → 直接下发 → 等 12 / 104',
    viduTitle: 'type=11 prompt_operation',
    viduLines: ['op_type="switch"', 'kind="background"', '仅 Vidu S3 支持'],
  },
];

export const ARCHITECTURE_MECHANISMS: ArchitectureMechanism[] = [
  {
    title: '单轮动作锁',
    detail:
      '四类动作 FC 共用 turnActionTriggered。本轮首个成功后，同轮其他动作类 FC 直接返回 skipped；下一次用户语音或文字才重置。',
  },
  {
    title: '动作下发时机',
    detail:
      'perform_action 与动作库动作先入队，等 Qwen 首帧音频或首段 type=10 后发 type=9，8 秒兜底；离线视频和参考图立即下发。',
  },
  {
    title: '文本不是动作',
    detail:
      'type=10 是回复文本，必须发；type=9 才是动作。离线视频走 type=16，参考图走 type=11，不要拿 type=10 解释动作。',
  },
  {
    title: 'FC 回执续答',
    detail:
      '处理完 FC 回传 function_call_output；本轮已有语音或文本输出时不再 response.create，避免数字人重复播报。',
  },
];

export const ARCHITECTURE_STARTUP_STEPS: string[] = [
  'POST /api/s2s/sessions',
  '读取人设 + 规则 + 全局配置',
  '创建 Vidu 组件会话',
  '浏览器 Vidu WS conn_init',
  'ARTC 订阅数字人画面',
  'Qwen WebRTC 建连 → live',
];

export const ARCHITECTURE_VIDU_MESSAGE_TYPES: ViduMessageType[] = [
  { type: '1', label: 'conn_init', detail: 'Vidu 信令建连后初始化' },
  { type: '5', label: '挂断', detail: '用户挂断或 60 秒空闲自动挂断' },
  { type: '7', label: '打断', detail: '用户重新说话、手动打断' },
  { type: '9', label: '动作', detail: 'perform_action / 动作库 / 手动动作测试' },
  { type: '10', label: '回复文本', detail: 'Qwen 文本按句下发，不是动作通道' },
  { type: '11', label: '参考图', detail: 'S3 prompt_operation，等 type=12 / 104' },
  { type: '12', label: '参考图 ack', detail: 'type=11 的中间回执' },
  { type: '16', label: '离线视频', detail: 'switch_avatar，切换播放离线视频' },
  { type: '104', label: '最终结果', detail: '离线视频 / 参考图等操作结果' },
];
