export interface ArchitectureInput {
  index: string;
  title: string;
  lines: string[];
}

export interface ArchitecturePersonaField {
  title: string;
  lines: string[];
  target: string;
}

export interface ArchitectureFcSpec {
  id: string;
  name: string;
  register: string;
  example: string;
  logic: string;
  diagramCase: string;
  route: string;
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
  'S2 + Omini 的真实交互流程、人设如何装配会话、四类 function call 的业务逻辑，以及它们如何进入并控制 Vidu。案例全部取自当前项目的人设、动作库与历史会话。';

export const ARCHITECTURE_PERSONA_SUMMARY =
  '人设 s2s_persona 定义数字人是谁、怎么说话、有哪些动作能力、什么时候触发。它不是用户输入，而是会话启动时由服务端读取并装配进 Omini 与 Vidu 的配置源。';

export const ARCHITECTURE_PERSONA_FIELDS: ArchitecturePersonaField[] = [
  {
    title: '身份与形象',
    lines: ['name / avatarId / avatarLabel', 'voice / minimaxVoiceId'],
    target: '→ Vidu 会话形象与音色',
  },
  {
    title: '人设文本',
    lines: ['persona（角色设定 / 语气 / 边界）'],
    target: '→ Omini 系统指令',
  },
  {
    title: '意图动作',
    lines: ['intentActionEnabled', 'intentActionDescription'],
    target: '→ perform_action 注册与工具描述',
  },
  {
    title: '触发规则',
    lines: ['offlineVideos / actionLibraryRules', 'referenceImageRules'],
    target: '→ 三类触发 FC 与规则快照',
  },
  {
    title: '空闲动作',
    lines: ['idleMotions（动作清单）'],
    target: '→ Vidu idle_motion',
  },
];

export const ARCHITECTURE_INPUTS: ArchitectureInput[] = [
  {
    index: '①',
    title: '系统指令（来自人设）',
    lines: ['persona + 行为规则 + 已注册 FC schema', '会话启动时由服务端装配，不是用户输入'],
  },
  {
    index: '②',
    title: '用户语音（原始输入）',
    lines: ['麦克风 → WebRTC 音频流'],
  },
  {
    index: '③',
    title: '可选视频（原始输入）',
    lines: ['摄像头帧 → WebRTC 视频轨', '默认关闭，会话中可开关'],
  },
];

export const ARCHITECTURE_FC_SPECS: ArchitectureFcSpec[] = [
  {
    id: 'perform-action',
    name: 'perform_action',
    register:
      '人设 intentActionEnabled=true、intentActionDescription 非空、全局 actionMaxPerReply>0；当前 5 条人设均开启',
    example:
      '真实会话 7af8e10a（avatar sit / L1-lucy）：「从椅子上站起来转了个圈」',
    logic:
      'Qwen 判断回复适合动作时调用；description 校验 2~40 字；入动作队列，等首帧音频或首段文本后发 type9（8 秒兜底）；同轮其他动作类 FC 跳过。',
    diagramCase: '真实会话（sit）：「从椅子上站起来转了个圈」',
    route: '入动作队列 → 等首帧 / 首句（8 秒兜底）',
    viduTitle: 'type=9 动作',
    viduLines: ['content="从椅子上站起来转了个圈"', '控制数字人执行该上半身动作'],
  },
  {
    id: 'play-offline-video',
    name: 'play_offline_video',
    register:
      '人设 offlineVideos 非空；当前 5 条人设均为空，该类 FC 尚未注册',
    example: '暂无真实触发案例：当前项目 5 条人设的 offlineVideos 都为空',
    logic:
      '配置后命中任意触发条件时调用；按 video_index 取对应离线视频签名 URL，立即发 type16 switch_avatar，清空本轮待发动作；同轮抑制 perform_action。',
    diagramCase: '当前 5 条人设均未配置 offlineVideos',
    route: '暂无真实触发案例；配置后立即下发',
    viduTitle: 'type=16 switch_avatar',
    viduLines: ['avatar_id +', 'switch_videos:[签名 URL]', '当前项目暂无真实视频样例'],
  },
  {
    id: 'trigger-action-library',
    name: 'trigger_action_library',
    register:
      '人设 actionLibraryRules 非空；L2-Nancy 已配置 1 条：用户要求跳舞时触发，可反复触发',
    example:
      '真实会话 b88a25fc（L2-Nancy / ss8）：「动作库已触发 · 跳舞 → 跟着节奏左右摇摆身体，双臂自然摆动，面带微笑」',
    logic:
      '按 rule_index 取规则对应动作库，从 actions 随机选 1 条；清空本轮待发动作并入队，等首帧音频 / 首句后发 type9；独立于 intentActionEnabled 与 actionMaxPerReply。',
    diagramCase: '真实会话（L2-Nancy）：跳舞 →「跟着节奏左右摇摆身体…」',
    route: '随机选动作 → 动作队列 → 等首帧 / 首句',
    viduTitle: 'type=9 动作',
    viduLines: [
      'content="跟着节奏左右摇摆身体，双臂自然摆动，面带微笑"',
      '同轮抑制 perform_action 与参考图',
    ],
  },
  {
    id: 'trigger-reference-image',
    name: 'trigger_reference_image',
    register:
      '人设 referenceImageRules 非空；当前 5 条人设未配置，历史会话触发过手持物品',
    example:
      '真实记录（2026-12-18，avatar ss4）：参考图已生效 · 手持物品；图集真实图片 844c3e725c45fe63b0693f969046e5fc.jpeg',
    logic:
      '按 rule_index 取规则并随机选 1 张候选图，按 imageId 取 data URI（会话内缓存）；直接发 type11 prompt_operation，等 type12 ack / type104 最终结果；仅 S3 支持。',
    diagramCase: '历史记录（ss4）：参考图已生效 · 手持物品',
    route: '随机选图 → data URI → 直接下发 → 等 12 / 104',
    viduTitle: 'type=11 prompt_operation',
    viduLines: [
      'kind="object" · op_type="switch"',
      'user_text="拿起并展示参考图中的物品"',
      '仅 Vidu S3 支持',
    ],
  },
];

export const ARCHITECTURE_MECHANISMS: ArchitectureMechanism[] = [
  {
    title: '人设是配置源',
    detail:
      '会话启动时读取人设：persona → 系统指令；intentActionDescription 与三类规则 → 注册 FC 与规则快照；avatarId / voice / idleMotions → Vidu。',
  },
  {
    title: '单轮动作锁',
    detail:
      '四类动作 FC 共用 turnActionTriggered。本轮首个成功后，同轮其他动作类 FC 直接返回 skipped；下一次用户语音或文字才重置。',
  },
  {
    title: '动作下发时机',
    detail:
      'perform_action 与动作库动作先入队，等 Qwen 首帧音频或首段文本后发 type9，8 秒兜底；离线视频和参考图立即下发。',
  },
  {
    title: '动作只走 type=9',
    detail:
      'type=10 仅用于对话文本记录，可不传；动作看 type=9，离线视频走 type=16，参考图走 type=11。',
  },
  {
    title: 'FC 结果是中间产物',
    detail:
      'function_call_output 在 FC 执行后通过 conversation.item.create 回传 Omini，不是原始用户输入；本轮已播报时不再 response.create。',
  },
];

export const ARCHITECTURE_STARTUP_STEPS: string[] = [
  'POST /api/s2s/sessions',
  '读取人设：系统指令 / FC 注册 / Vidu 参数',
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
  { type: '11', label: '参考图', detail: 'S3 prompt_operation，等 type=12 / 104' },
  { type: '12', label: '参考图 ack', detail: 'type=11 的中间回执' },
  { type: '16', label: '离线视频', detail: 'switch_avatar，切换播放离线视频' },
  { type: '104', label: '最终结果', detail: '离线视频 / 参考图等操作结果' },
];
