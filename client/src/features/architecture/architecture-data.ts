export interface ArchitectureInput {
  index: string;
  title: string;
  detail: string;
}

export interface ArchitecturePersonaCard {
  id: 'voice' | 'action' | 'special' | 'avatar';
  label: string;
  title: string;
  target: string;
  lines: string[];
  example: string;
  note: string;
}

export interface ArchitectureOminiRow {
  id: 'instructions' | 'perform-action' | 'special-fc' | 'runtime';
  title: string;
  badge: string;
  lines: string[];
  examples: string[];
}

export interface ArchitectureViduPort {
  id: 'voice' | 'action' | 'special';
  title: string;
  detail: string;
  example: string;
}

export interface ArchitectureViduPanel {
  imageTitle: string;
  imageLines: string[];
  imageExample: string;
  portsTitle: string;
  ports: ArchitectureViduPort[];
  stageTitle: string;
  stageLine: string;
  stageExample: string;
  timingNote: string;
  timingLines: string[];
  timingExample: string;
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
  '以 L2-Nancy 为例：左边人设写业务内容，中间 Omini 负责 instructions + FC 实现，右边 Vidu 按人设形象渲染。';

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
    target: '写进 Omini · instructions',
    lines: ['站在卧室，面向镜头', '说话简短、爱撒娇', '会冲镜头打趣、踢腿'],
    example: '用户问“在干嘛” → 撒娇回“刚在卧室等你呀”',
    note: 'Omini 把它写进 instructions，决定语气和内容。',
  },
  {
    id: 'action',
    label: '做什么',
    title: '动作描述 + 动作库',
    target: '写进 perform_action',
    lines: ['平时从正面站立开始，做完回到正面站立，双手下放', '用户要求跳舞时，从动作库随机 1 条'],
    example: '普通回复 → 抬手下放回到站姿；用户说“跳个舞” → 随机 1 条跳舞动作',
    note: 'Omini 把动作描述写进工具描述；命中规则时走 library 随机选库。',
  },
  {
    id: 'special',
    label: '何时变化',
    title: '离线视频 / 参考图规则',
    target: '配了才注册对应 FC',
    lines: ['离线视频：完整舞蹈 / 特定表演 → 播整段视频', '参考图：换衣 / 拿物品 / 换背景 → 下发参考图（仅 S3）'],
    example: '用户说“把外套递给我” → 下发“拿起并展示参考图”的图',
    note: 'Nancy 当前未配置；配置后 Omini 才会多出这两个 FC。',
  },
  {
    id: 'avatar',
    label: '形象图',
    title: 'Vidu 形象',
    target: '只交给 Vidu · 不进 Omini',
    lines: ['Nancy 的形象 ss8', '正面站在卧室的画面', '写文本 / 动作时要参考它'],
    example: '镜头只拍上半身 → 动作只写上半身',
    note: '形象图不写进 Omini；但写人设文本和动作描述时要按这个画面来写。',
  },
];

export const ARCHITECTURE_OMINI_ROWS: ArchitectureOminiRow[] = [
  {
    id: 'instructions',
    title: 'instructions ← 人设文本',
    badge: '说什么',
    lines: [
      '把 Nancy 的人设文本写进 system instructions',
      '模型按它决定说什么、用什么语气',
      '输出 24k PCM 语音 → Vidu 音频轨',
    ],
    examples: ['用户问“在干嘛” → 撒娇回“刚在卧室等你呀”'],
  },
  {
    id: 'perform-action',
    title: 'perform_action · 每轮 1 次',
    badge: '做什么',
    lines: [
      'intent：工具描述 = 人设动作描述，生成本轮动作',
      'library：命中动作库规则时，按 rule_index 随机 1 条',
      'FC 返回立即发 type9，不等语音',
    ],
    examples: [
      '普通回复 → “抬手下放，回到正面站立”',
      '用户说“跳个舞” → mode=library，随机跳舞动作',
    ],
  },
  {
    id: 'special-fc',
    title: '特殊 FC · 配了规则才注册',
    badge: '何时变化',
    lines: [
      'play_offline_video → type16 播整段离线视频',
      'trigger_reference_image → type11 下发参考图（仅 S3）',
      '与 perform_action 互不互斥，可同轮下发',
    ],
    examples: [
      '用户说“完整跳一遍” → play_offline_video(1)',
      '用户说“把外套递给我” → trigger_reference_image(1)',
    ],
  },
  {
    id: 'runtime',
    title: '运行规则',
    badge: '每轮',
    lines: [
      '每轮必须且只能调用 1 次 perform_action',
      'FC 结果回传 Omini；动作 / 视频 / 参考图互不清空',
    ],
    examples: ['一轮里同时有语音 + type9；命中规则时再叠加 type16 / type11'],
  },
];

export const ARCHITECTURE_VIDU_PANEL: ArchitectureViduPanel = {
  imageTitle: '形象图 · ss8',
  imageLines: ['来自人设，不经过 Omini', '写文本 / 动作时已参考'],
  imageExample: '例：Nancy 正面站在卧室',
  portsTitle: '数字人端口',
  ports: [
    {
      id: 'voice',
      title: '语音端口 · PCM',
      detail: '音频轨 → 口型 / 声音',
      example: '例：Nancy 撒娇回应',
    },
    {
      id: 'action',
      title: '动作端口 · type9',
      detail: '身体动作 / 动作库随机动作',
      example: '例：随机跳舞动作',
    },
    {
      id: 'special',
      title: '特殊端口 · type16 / type11',
      detail: '离线视频 / 参考图（仅 S3）',
      example: '例：整段舞蹈视频 / 拿起外套',
    },
  ],
  stageTitle: 'ARTC 主舞台',
  stageLine: '画面 + 声音',
  stageExample: '例：看到 Nancy 边说话边跳舞',
  timingNote: '动作先下发',
  timingLines: ['Vidu 动作渲染比声音慢', 'perform_action 返回即发 type9'],
  timingExample: '例：语音刚开口，动作已就位',
};

export const ARCHITECTURE_FC_SPECS: ArchitectureFcSpec[] = [
  {
    id: 'perform-action',
    name: 'perform_action',
    when: '每轮固定存在',
    example:
      'Nancy 普通回复 → 抬手下放回到站姿；用户说“跳个舞” → 命中动作库，随机一条跳舞动作',
    logic:
      '每轮必须且只能调用 1 次。intent 模式把动作描述作为工具描述生成本轮动作；library 模式命中动作库规则时按 rule_index 随机选 1 条。FC 返回后立即发 type9，不等语音。',
    viduTitle: 'type=9 动作',
    viduLines: ['动作描述或动作库随机动作', 'Vidu 用 ss8 形象渲染动作'],
  },
  {
    id: 'play-offline-video',
    name: 'play_offline_video',
    when: '人设配了离线视频规则才注册；Nancy 未配置',
    example:
      '用户要求“完整跳一遍这支舞”且人设配了对应视频 → 直接播放整段视频',
    logic:
      '按触发条件命中后，按 video_index 取视频签名地址播放整段离线视频；不占用动作，每轮动作仍可同时存在。当前 5 条人设都没有配置。',
    viduTitle: 'type=16 离线视频',
    viduLines: ['播放视频签名地址', '播完回到数字人画面'],
  },
  {
    id: 'trigger-reference-image',
    name: 'trigger_reference_image',
    when: '人设配了参考图规则才注册；仅 Vidu S3；Nancy 未配置',
    example:
      '用户说“把外套递给我” → 下发图集里的外套图，并带指令“拿起并展示参考图中的物品”；历史会话跑通过手持物品',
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
    title: '人设只写业务内容',
    detail:
      '人设里只写说什么、做什么、何时变化；intentActionDescription、actionLibraryRules、tools 这些实现细节由 Omini 侧装配。',
  },
  {
    title: '形象图不写进 Omini',
    detail:
      '形象图只交给 Vidu 渲染；但写人设文本和动作描述时要参考它，否则动作和画面里的站姿、景别会对不上。',
  },
  {
    title: '动作不等语音',
    detail:
      'perform_action 返回就发 type9；Vidu 动作渲染执行比声音慢，提前下发让动作先到位。三类 FC 可同轮叠加。',
  },
];

export const ARCHITECTURE_STARTUP_STEPS: string[] = [
  '保存人设：形象图 + 人设文本 + 动作描述 + 特殊规则',
  '创建 Vidu 会话，带入选定形象',
  '浏览器连 Vidu 信令与 ARTC 主舞台',
  'Omini 装配 instructions 与 tools（动作描述、动作库规则、特殊规则）',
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
