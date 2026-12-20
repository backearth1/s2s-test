export interface ArchitectureInput {
  index: string;
  title: string;
  lines: string[];
}

export interface ArchitecturePersonaDrivenPort {
  id: string;
  personaTitle: string;
  personaField: string;
  defines: string;
  effect: string;
  arrowLabel: string;
  portTitle: string;
  portType: string;
  portLines: string[];
  realCase: string;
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
  'S2 + Omini 的真实交互流程：人设定义写在 Omini 内部，决定语音内容与四类 FC 的触发；输出再分别发送到 Vidu 的语音、动作、离线视频与参考图端口。案例全部取自当前项目的人设、动作库与历史会话。';

export const ARCHITECTURE_PERSONA_SUMMARY =
  '人设不是外部输入，而是写在 Omini 内部的决策配置：persona 文本决定语音说什么、怎么说；意图动作决定每轮对话的动作；动作库规则、离线视频规则、参考图规则分别决定特殊动作、特殊要求和特定物品触发的下发端口。';

export const ARCHITECTURE_PERSONA_DRIVEN_PORTS: ArchitecturePersonaDrivenPort[] = [
  {
    id: 'voice',
    personaTitle: '人设文本',
    personaField: 'persona',
    defines: '角色设定 / 语气 / 边界',
    effect: '决定 Omini 输出语音的内容与表达方式',
    arrowLabel: '语音内容',
    portTitle: '语音端口 · 24k PCM',
    portType: '音频',
    portLines: ['PcmFeeder → Vidu WS 音频轨', '口型 / 声音统一由 ARTC 输出'],
    realCase: '由 persona 文本决定说什么、怎么说',
  },
  {
    id: 'perform-action',
    personaTitle: '意图动作',
    personaField: 'intentActionEnabled / intentActionDescription',
    defines: '每轮回复是否评估动作、动作描述怎么写',
    effect: '决定每轮对话对应的动作（perform_action）',
    arrowLabel: '每轮动作',
    portTitle: '动作端口 · perform_action',
    portType: 'type=9 动作',
    portLines: ['每轮最多 1 个动作类 FC', '等首帧音频 / 首句后下发（8 秒兜底）'],
    realCase: '真实会话：从椅子上站起来转了个圈',
  },
  {
    id: 'trigger-action-library',
    personaTitle: '动作库规则',
    personaField: 'actionLibraryRules',
    defines: '触发条件 + 目标动作库',
    effect: '触发特殊动作时，从动作库随机选 1 条（trigger_action_library）',
    arrowLabel: '特殊动作',
    portTitle: '动作库端口 · trigger_action_library',
    portType: 'type=9 动作',
    portLines: ['动作库随机选 1 条', '同轮抑制 perform_action 与参考图'],
    realCase: '真实会话：跳舞 → 跟着节奏左右摇摆身体…',
  },
  {
    id: 'play-offline-video',
    personaTitle: '离线视频规则',
    personaField: 'offlineVideos',
    defines: '触发条件 + 完整离线视频',
    effect: '触发特殊要求时，播放完整离线视频（play_offline_video，如跳一段完整舞蹈）',
    arrowLabel: '特殊要求',
    portTitle: '离线视频端口 · play_offline_video',
    portType: 'type=16 switch_avatar',
    portLines: ['switch_videos:[签名 URL]', '命中后立即下发并清空待发动作'],
    realCase: '当前 5 条人设未配置 offlineVideos',
  },
  {
    id: 'trigger-reference-image',
    personaTitle: '参考图规则',
    personaField: 'referenceImageRules',
    defines: '触发条件 + 参考图候选',
    effect: '触发特定物品 / 服装时，下发参考图（trigger_reference_image，如换衣服）',
    arrowLabel: '特定物品',
    portTitle: '参考图端口 · trigger_reference_image',
    portType: 'type=11 prompt_operation',
    portLines: ['kind=object · user_text=拿起并展示…', '仅 Vidu S3；等 type=12 / 104'],
    realCase: '历史记录：参考图已生效 · 手持物品',
  },
];

export const ARCHITECTURE_INPUTS: ArchitectureInput[] = [
  {
    index: '①',
    title: '用户语音',
    lines: ['麦克风 → WebRTC 音频流'],
  },
  {
    index: '②',
    title: '用户文字（可选）',
    lines: ['文字提问 → 同一 Omini 会话'],
  },
  {
    index: '③',
    title: '可选视频',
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
      '配置后命中特殊要求（如跳一段完整舞蹈）时调用；按 video_index 取对应离线视频签名 URL，立即发 type16 switch_avatar，清空本轮待发动作；同轮抑制 perform_action。',
    diagramCase: '当前 5 条人设均未配置 offlineVideos',
    route: '特殊要求 → 立即播放完整视频',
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
      '触发特殊动作时，按 rule_index 取规则对应动作库，从 actions 随机选 1 条；清空本轮待发动作并入队，等首帧音频 / 首句后发 type9；独立于 intentActionEnabled 与 actionMaxPerReply。',
    diagramCase: '真实会话（L2-Nancy）：跳舞 →「跟着节奏左右摇摆身体…」',
    route: '特殊动作 → 动作库随机选 1 条 → 等首帧 / 首句',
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
      '触发特定物品 / 服装（如换衣服）时，按 rule_index 取规则并随机选 1 张候选图，按 imageId 取 data URI（会话内缓存）；直接发 type11 prompt_operation，等 type12 ack / type104 最终结果；仅 S3 支持。',
    diagramCase: '历史记录（ss4）：参考图已生效 · 手持物品',
    route: '特定物品 / 服装 → 随机选图 → 直接下发 → 等 12 / 104',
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
    title: '人设写在 Omini 内部',
    detail:
      '人设不是外部输入：persona 文本决定语音内容；意图动作决定每轮动作；动作库 / 离线视频 / 参考图规则分别决定特殊动作、特殊要求与特定物品的下发端口。',
  },
  {
    title: '语音与动作端口',
    detail:
      '语音走 24k PCM → PcmFeeder → Vidu WS 音频；动作与动作库走 type=9，每轮仅 1 个动作类 FC 生效。',
  },
  {
    title: '特殊要求端口',
    detail:
      '离线视频走 type=16 switch_avatar（如跳一段完整舞蹈）；参考图走 type=11 prompt_operation（如换衣服，仅 S3，等 type=12 / 104）。',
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
