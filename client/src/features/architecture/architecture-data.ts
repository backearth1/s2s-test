export interface ArchitectureInput {
  index: string;
  title: string;
  detail: string;
}

export interface ArchitecturePersonaCard {
  id: 'voice' | 'action' | 'rules' | 'avatar';
  label: string;
  title: string;
  field: string;
  target: string;
  lines: string[];
  note: string;
}

export interface ArchitectureFlowRow {
  id: 'voice' | 'action' | 'special';
  title: string;
  badge: string;
  lines: string[];
}

export interface ArchitectureFcSpec {
  id: string;
  name: string;
  when: string;
  example: string;
  logic: string;
  viduTitle: string;
  viduLines: string[];
}

export interface ArchitectureScenarioStep {
  label: string;
  detail: string;
}

export interface ArchitectureScenario {
  title: string;
  steps: ArchitectureScenarioStep[];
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

export interface ArchitectureViduPanel {
  imageTitle: string;
  imageLines: string[];
  renderTitle: string;
  renderLines: string[];
  stageTitle: string;
  stageLine: string;
  timingNote: string;
  timingLines: string[];
}

export const ARCHITECTURE_TITLE = 'S2 + Omini 流程架构';

export const ARCHITECTURE_SUBTITLE =
  '以 L2-Nancy 为例：人设决定说什么、做什么、何时变化；形象图只交给 Vidu 渲染，不写进 Omini。';

export const ARCHITECTURE_INPUTS: ArchitectureInput[] = [
  { index: '①', title: '说话', detail: '麦克风实时收音' },
  { index: '②', title: '打字', detail: '文字提问进同一会话' },
  { index: '③', title: '摄像头（可选）', detail: '默认关闭，可中途打开' },
];

export const ARCHITECTURE_PERSONA_CARDS: ArchitecturePersonaCard[] = [
  {
    id: 'voice',
    label: '说什么',
    title: '人设文本',
    field: 'persona',
    target: '写进 Omini · 决定语音',
    lines: ['站在卧室，面向镜头', '说话简短、爱撒娇', '会冲镜头打趣、踢腿'],
    note: 'Omini 按这段文字决定语气和内容，再输出语音让数字人开口。',
  },
  {
    id: 'action',
    label: '做什么',
    title: '动作描述',
    field: 'intentActionDescription',
    target: '写进 perform_action · 每轮 1 次',
    lines: ['从正面站立开始', '做完回到正面站立', '双手自然下放'],
    note: '普通回复每轮都按这段描述生成动作；动作要和形象当前的站姿对得上。',
  },
  {
    id: 'rules',
    label: '何时变化',
    title: '动作库规则',
    field: 'actionLibraryRules',
    target: '命中后走 library 分支',
    lines: ['用户要求跳舞', '可反复要求，每次都触发', '随机 1 条跳舞动作'],
    note: '没命中动作库时走动作描述；命中后改为从动作库随机选 1 条。',
  },
  {
    id: 'avatar',
    label: '形象图',
    title: 'Vidu 形象',
    field: 'avatarId / avatarLabel',
    target: '只交给 Vidu · 不进 Omini',
    lines: ['Nancy 的形象 ss8', '正面站立的卧室画面', '写文本 / 动作时要参考'],
    note: '形象图不写进 Omini 上下文；但它决定镜头里能看到什么。写人设文本和动作描述时要按这个形象来写，所以动作要求从正面站立开始、回到正面站立。',
  },
];

export const ARCHITECTURE_OMINI_ROWS: ArchitectureFlowRow[] = [
  {
    id: 'voice',
    title: '说什么',
    badge: '语音 PCM',
    lines: [
      '按人设文本决定内容与语气',
      'Nancy：简短、撒娇，会冲镜头打趣',
      '语音走音频轨，驱动数字人口型',
    ],
  },
  {
    id: 'action',
    title: '做什么',
    badge: 'type9 动作',
    lines: [
      '每轮调用 1 次 perform_action',
      '普通回复：按动作描述生成（正面站立 → 回到正面站立）',
      '用户要求跳舞：命中动作库规则 → 随机 1 条',
      'FC 结果返回就发 type9，不等语音',
    ],
  },
  {
    id: 'special',
    title: '何时变化',
    badge: 'type16 / type11',
    lines: [
      '离线视频：命中要求 → 播整段视频；Nancy 未配置',
      '参考图：换衣 / 拿物品 / 换背景 → 下发参考图（仅 S3）；Nancy 未配置',
    ],
  },
];

export const ARCHITECTURE_SCENARIO: ArchitectureScenario = {
  title: 'L2-Nancy · 用户说“跳个舞”',
  steps: [
    {
      label: '语音',
      detail: 'Nancy 用简短、撒娇的口吻回一句',
    },
    {
      label: '动作',
      detail: '命中“要求跳舞” → perform_action 随机 1 条 → 立即发 type9',
    },
    {
      label: '画面',
      detail: 'Vidu 用 ss8 形象同时出声 + 跳舞',
    },
  ],
};

export const ARCHITECTURE_VIDU_PANEL: ArchitectureViduPanel = {
  imageTitle: '形象图 · ss8',
  imageLines: ['来自人设的形象图', '不经过 Omini，只给 Vidu 渲染'],
  renderTitle: '数字人组件',
  renderLines: [
    '口型 ← 语音 PCM',
    '身体动作 ← type9',
    '特殊内容 ← type16 / type11',
    '当前 Nancy 只用到口型 + 动作',
  ],
  stageTitle: 'ARTC 主舞台',
  stageLine: '用户看到 Nancy 边说话边跳舞',
  timingNote: '动作为什么能先到',
  timingLines: ['Vidu 动作渲染比声音慢', '所以 FC 返回就直接发 type9'],
};

export const ARCHITECTURE_FC_SPECS: ArchitectureFcSpec[] = [
  {
    id: 'perform-action',
    name: 'perform_action',
    when: '每轮固定存在',
    example:
      'Nancy 普通回复：从正面站立开始，做完回到正面站立；用户说“跳个舞”：命中动作库，随机一条跳舞动作',
    logic:
      '每轮必须且只能调用 1 次。平时按动作描述生成（intent）；命中动作库规则时改为随机选 1 条（library）。FC 结果返回后立即发 type9，不等语音。',
    viduTitle: 'type=9 动作',
    viduLines: ['动作描述或动作库随机动作', 'Vidu 用 ss8 形象渲染动作'],
  },
  {
    id: 'play-offline-video',
    name: 'play_offline_video',
    when: '人设配了离线视频规则才出现；Nancy 未配置',
    example:
      '例：用户要求“完整跳一遍这支舞”，人设里配了对应视频 → 直接播放整段视频',
    logic:
      '按触发条件命中后，播放人设里保存的完整离线视频；不占用动作，每轮动作仍可同时存在。当前 5 条人设都没有配置。',
    viduTitle: 'type=16 离线视频',
    viduLines: ['播放视频签名地址', '播完回到数字人画面'],
  },
  {
    id: 'trigger-reference-image',
    name: 'trigger_reference_image',
    when: '人设配了参考图规则才出现；仅 Vidu S3；Nancy 未配置',
    example:
      '例：用户说“把外套递给我” → 下发图集里的外套图，并带指令“拿起并展示参考图中的物品”；历史会话跑通过手持物品',
    logic:
      '按触发条件随机选 1 张参考图，带对应指令发给 Vidu，等 Vidu 确认生效；不占用动作。',
    viduTitle: 'type=11 参考图',
    viduLines: [
      '类别：服装 / 手持物品 / 背景',
      '指令如“换上参考图中的服装”',
      '仅 Vidu S3，等 Vidu 确认生效',
    ],
  },
];

export const ARCHITECTURE_MECHANISMS: ArchitectureMechanism[] = [
  {
    title: '形象图不写进 Omini',
    detail:
      '人设的形象图只交给 Vidu 渲染；但写人设文本和动作描述时要参考它，否则动作和画面里的站姿、景别会对不上。',
  },
  {
    title: '动作不等语音',
    detail:
      'perform_action 返回就发 type9；Vidu 动作渲染执行比声音慢，提前下发让动作先到位。',
  },
  {
    title: '三类 FC 可以同轮叠加',
    detail:
      '动作每轮 1 次；离线视频、参考图命中时各自下发，不互相占用，也不清空动作。',
  },
];

export const ARCHITECTURE_STARTUP_STEPS: string[] = [
  '保存人设：形象图 + 人设文本 + 动作描述 + 特殊规则',
  '创建 Vidu 会话，带入选定形象',
  '浏览器连 Vidu 信令与 ARTC 主舞台',
  '把人设写进 Omini：文本进 instructions，动作描述与规则进 tools',
  '开始对话：说什么、做什么、何时变化同时生效',
];

export const ARCHITECTURE_VIDU_MESSAGE_TYPES: ViduMessageType[] = [
  { type: '1', label: 'conn_init', detail: '建立 Vidu 信令连接' },
  { type: '5', label: '挂断', detail: '结束会话，释放 ARTC' },
  { type: '7', label: '打断', detail: '用户重新说话或手动打断' },
  { type: '9', label: '动作', detail: '每轮动作 / 动作库随机动作' },
  { type: '11', label: '参考图', detail: '下发服装 / 物品 / 背景图' },
  { type: '12', label: '参考图回执', detail: 'Vidu 已收到参考图' },
  { type: '16', label: '离线视频', detail: '切换播放整段离线视频' },
  { type: '104', label: '最终结果', detail: '离线视频 / 参考图操作完成' },
];
