import { S2S_REFERENCE_KIND_LABELS } from '@shared/api.interface';
import type {
  S2SActionLibrary,
  S2SAvatar,
  S2SPersona,
  S2SReferenceAsset,
} from '@shared/api.interface';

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
  fullText?: string;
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

export interface ArchitectureModel {
  personaId: string;
  personaName: string;
  personaUpdatedAt: string;
  subtitle: string;
  personaCards: ArchitecturePersonaCard[];
  ominiRows: ArchitectureOminiRow[];
  viduPanel: ArchitectureViduPanel;
  fcSpecs: ArchitectureFcSpec[];
  mechanisms: ArchitectureMechanism[];
  startupSteps: string[];
  viduMessageTypes: ViduMessageType[];
  missingFields: string[];
  avatarCoverUrl?: string;
}

export const ARCHITECTURE_TITLE = 'S2 + Omini 流程架构';
export const ARCHITECTURE_TARGET_PERSONA_NAME = 'L2-Nancy';

export const ARCHITECTURE_INPUTS: ArchitectureInput[] = [
  { index: '①', title: '说话', detail: '麦克风实时收音' },
  { index: '②', title: '打字', detail: '文字提问进同一会话' },
  { index: '③', title: '摄像头（可选）', detail: '默认关闭，可中途打开' },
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

const MECHANISMS: ArchitectureMechanism[] = [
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

function compactText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function truncate(value: string, maxChars: number): string {
  const normalized = compactText(value);
  if (normalized.length <= maxChars) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(1, maxChars - 1))}…`;
}

function wrapText(value: string, maxChars: number, maxLines: number): string[] {
  const normalized = compactText(value);
  if (!normalized) {
    return [];
  }
  const clauses =
    normalized.match(/[^，。；！？,.!?;]+[，。；！？,.!?;]?/g) ?? [normalized];
  const lines: string[] = [];
  let current = '';

  const pushChunk = (chunk: string): void => {
    if (!current) {
      current = chunk;
      return;
    }
    if (current.length + chunk.length <= maxChars) {
      current += chunk;
      return;
    }
    lines.push(current);
    current = chunk;
  };

  clauses.forEach((clause: string) => {
    if (clause.length <= maxChars) {
      pushChunk(clause);
      return;
    }
    if (current) {
      lines.push(current);
      current = '';
    }
    for (let index = 0; index < clause.length; index += maxChars) {
      lines.push(clause.slice(index, index + maxChars));
    }
  });
  if (current) {
    lines.push(current);
  }
  if (lines.length <= maxLines) {
    return lines;
  }
  const sliced = lines.slice(0, maxLines);
  sliced[maxLines - 1] = `${sliced[maxLines - 1].slice(0, maxChars - 1)}…`;
  return sliced;
}

function referenceRuleSummary(
  rule: S2SPersona['referenceImageRules'][number],
  assets: S2SReferenceAsset[],
): string {
  const kind = S2S_REFERENCE_KIND_LABELS[rule.kind];
  const ids = rule.referenceImageIds ?? [];
  const matched = ids
    .map((id: string) => assets.find((asset: S2SReferenceAsset) => asset.id === id))
    .filter((asset): asset is S2SReferenceAsset => Boolean(asset));
  const first = matched[0];
  const count = Math.max(ids.length, matched.length);
  const userText = first?.userText?.trim();
  return `${kind} ${count} 张${userText ? `（${userText}）` : ''}`;
}

export function buildArchitectureModel(input: {
  persona: S2SPersona;
  actionLibraries: S2SActionLibrary[];
  referenceAssets: S2SReferenceAsset[];
  avatars: S2SAvatar[];
}): ArchitectureModel {
  const { persona, actionLibraries, referenceAssets, avatars } = input;
  const librariesById = new Map<string, S2SActionLibrary>(
    actionLibraries.map((library: S2SActionLibrary) => [library.id, library]),
  );
  const avatar = avatars.find((item: S2SAvatar) => item.id === persona.avatarId);
  const personaText = compactText(persona.persona);
  const actionText = compactText(persona.intentActionDescription);
  const avatarLabel =
    compactText(persona.avatarLabel) || compactText(avatar?.name) || '未配置';
  const avatarId = compactText(persona.avatarId) || '未配置';

  const actionRuleItems = (persona.actionLibraryRules ?? []).map((rule) => ({
    trigger: compactText(rule.triggerCondition) || '未填写触发条件',
    library:
      compactText(librariesById.get(rule.actionLibraryId)?.name) ||
      '未找到动作库',
  }));
  const libraryNames = Array.from(
    new Set(actionRuleItems.map((item) => item.library)),
  );
  const offlineRules = (persona.offlineVideos ?? []).map((video) => ({
    trigger: compactText(video.triggerCondition) || '未填写触发条件',
    fileName: compactText(video.fileName) || '未命名视频',
  }));
  const referenceRules = (persona.referenceImageRules ?? []).map((rule) => ({
    trigger: compactText(rule.triggerCondition) || '未填写触发条件',
    summary: referenceRuleSummary(rule, referenceAssets),
  }));

  const missingFields: string[] = [];
  if (!personaText) {
    missingFields.push('人设文本');
  }
  if (!actionText) {
    missingFields.push('动作描述');
  }
  if (actionRuleItems.length === 0) {
    missingFields.push('动作库规则');
  }
  if (offlineRules.length === 0) {
    missingFields.push('离线视频');
  }
  if (referenceRules.length === 0) {
    missingFields.push('参考图规则');
  }
  if (!compactText(persona.avatarId) && !compactText(persona.avatarLabel)) {
    missingFields.push('形象图');
  }

  const voiceLines = personaText
    ? wrapText(personaText, 22, 3)
    : ['未配置人设文本'];
  const actionLines = [
    ...(actionText ? wrapText(actionText, 24, 2) : ['未配置动作描述']),
    actionRuleItems.length > 0
      ? `动作库：${libraryNames.join('、')}（${actionRuleItems.length} 条规则）`
      : '动作库规则：未配置',
  ];
  const firstActionRule = actionRuleItems[0];
  const firstOfflineRule = offlineRules[0];
  const firstReferenceRule = referenceRules[0];
  const voiceName = compactText(persona.voice) || '未配置';
  const actionExampleParts: string[] = [];
  if (actionText) {
    actionExampleParts.push(`intent「${truncate(actionText, 44)}」`);
  }
  if (firstActionRule) {
    actionExampleParts.push(
      `library「${truncate(firstActionRule.trigger, 40)}」→「${firstActionRule.library}」`,
    );
  }
  const actionExample =
    actionExampleParts.length > 0
      ? actionExampleParts.join('；')
      : 'intentActionDescription=空 · actionLibraryRules=0';

  const specialExampleParts: string[] = [];
  if (firstOfflineRule) {
    specialExampleParts.push(
      `offlineVideos[0]「${truncate(firstOfflineRule.trigger, 40)}」→「${firstOfflineRule.fileName}」`,
    );
  }
  if (firstReferenceRule) {
    specialExampleParts.push(
      `referenceImageRules[0]「${truncate(firstReferenceRule.trigger, 40)}」→ ${firstReferenceRule.summary}`,
    );
  }
  const specialExample =
    specialExampleParts.length > 0
      ? specialExampleParts.join('；')
      : 'offlineVideos=0 · referenceImageRules=0';
  const avatarExample =
    compactText(persona.avatarId) || compactText(persona.avatarLabel)
      ? `avatarId=${avatarId} · avatarLabel=${avatarLabel}`
      : 'avatarId / avatarLabel 为空';

  const personaCards: ArchitecturePersonaCard[] = [
    {
      id: 'voice',
      label: '说什么',
      title: '人设文本',
      target: '写进 Omini · instructions',
      lines: voiceLines,
      fullText: personaText || undefined,
      example: personaText
        ? `persona「${truncate(personaText, 48)}」`
        : 'persona=空 · instructions 暂无可引用内容',
      note: personaText
        ? 'Omini 把它写进 instructions，决定语气和内容。'
        : '当前未配置人设文本；补充后 Omini 的 instructions 会自动更新。',
    },
    {
      id: 'action',
      label: '做什么',
      title: '动作描述 + 动作库',
      target: '写进 perform_action',
      lines: actionLines,
      fullText: actionText || undefined,
      example: actionExample,
      note:
        actionRuleItems.length > 0
          ? 'Omini 把动作描述写进工具描述；命中规则时走 library 随机选库。'
          : '当前未配置动作库规则；补充后 Omini 会自动注册 library 分支。',
    },
    {
      id: 'special',
      label: '何时变化',
      title: '离线视频 / 参考图规则',
      target: '配了才注册对应 FC',
      lines: [
        offlineRules.length > 0
          ? `离线视频：${offlineRules.length} 条（${truncate(firstOfflineRule.trigger, 12)}）`
          : '离线视频：未配置',
        referenceRules.length > 0
          ? `参考图：${referenceRules.length} 条（${truncate(firstReferenceRule.trigger, 12)}）`
          : '参考图：未配置',
      ],
      example: specialExample,
      note:
        offlineRules.length > 0 || referenceRules.length > 0
          ? '配置后 Omini 才会注册对应 FC；可与动作同轮下发。'
          : '当前未配置；补充离线视频 / 参考图规则后，Omini 会自动注册对应 FC。',
    },
    {
      id: 'avatar',
      label: '形象图',
      title: 'Vidu 形象',
      target: '只交给 Vidu · 不进 Omini',
      lines: [
        `形象：${avatarLabel}`,
        `形象 ID：${avatarId}`,
        '写文本 / 动作时要参考它',
      ],
      example: avatarExample,
      note: '形象图不写进 Omini；但写人设文本和动作描述时要按这个画面来写。',
    },
  ];

  const ominiRows: ArchitectureOminiRow[] = [
    {
      id: 'instructions',
      title: 'instructions ← 人设文本',
      badge: '说什么',
      lines: [
        `instructions 注入「${persona.name}」人设文本`,
        personaText ? `内容预览：${truncate(personaText, 28)}` : '人设文本未配置',
        '输出 24k PCM 语音 → Vidu 音频轨',
      ],
      examples: [
        personaText
          ? `instructions ← 「${truncate(personaText, 50)}」`
          : 'persona=空 · instructions 暂无可引用内容',
      ],
    },
    {
      id: 'perform-action',
      title: 'perform_action · 每轮 1 次',
      badge: '做什么',
      lines: [
        `intent：工具描述 = ${actionText ? truncate(actionText, 30) : '未配置动作描述'}`,
        actionRuleItems.length > 0
          ? `library：${actionRuleItems.length} 条规则 · ${libraryNames.join('、')}`
          : 'library：未配置动作库规则',
        'FC 返回立即发 type9，不等语音',
      ],
      examples: [
        actionText
          ? `perform_action.intent「${truncate(actionText, 44)}」`
          : 'intentActionDescription=空',
        firstActionRule
          ? `perform_action.library「${truncate(firstActionRule.trigger, 40)}」→「${firstActionRule.library}」`
          : 'actionLibraryRules=0',
      ],
    },
    {
      id: 'special-fc',
      title: '特殊 FC · 配了规则才注册',
      badge: '何时变化',
      lines: [
        `play_offline_video：${offlineRules.length > 0 ? `${offlineRules.length} 条规则` : '未配置'}`,
        `trigger_reference_image：${referenceRules.length > 0 ? `${referenceRules.length} 条规则` : '未配置'}（仅 S3）`,
        '与 perform_action 互不互斥，可同轮下发',
      ],
      examples: [
        firstOfflineRule
          ? `offlineVideos[0]「${truncate(firstOfflineRule.trigger, 36)}」→「${firstOfflineRule.fileName}」`
          : 'offlineVideos=0 → 不注册 play_offline_video',
        firstReferenceRule
          ? `referenceImageRules[0]「${truncate(firstReferenceRule.trigger, 36)}」→ ${firstReferenceRule.summary}`
          : 'referenceImageRules=0 → 不注册 trigger_reference_image',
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
      examples: [
        `persona=${persona.name}（${personaText.length} 字）· actionLibraryRules=${actionRuleItems.length} · offlineVideos=${offlineRules.length} · referenceImageRules=${referenceRules.length}`,
      ],
    },
  ];

  const viduPanel: ArchitectureViduPanel = {
    imageTitle: `形象图 · ${avatarLabel}`,
    imageLines: [
      `形象 ID：${avatarId}`,
      '不经过 Omini；写文本 / 动作时要参考',
    ],
    imageExample: `例：avatarLabel=${avatarLabel} · ID=${avatarId}`,
    portsTitle: '数字人端口',
    ports: [
      {
        id: 'voice',
        title: '语音端口 · PCM',
        detail: `音色：${compactText(persona.voice) || '未配置'} → 口型 / 声音`,
        example: `例：voice=${voiceName} → 口型 / 声音`,
      },
      {
        id: 'action',
        title: '动作端口 · type9',
        detail:
          libraryNames.length > 0
            ? `动作描述 /「${libraryNames[0]}」随机动作`
            : '动作描述 / 动作库随机动作',
        example: firstActionRule
          ? `例：library「${truncate(firstActionRule.trigger, 36)}」→「${firstActionRule.library}」`
          : actionText
            ? `例：intent「${truncate(actionText, 36)}」`
            : '例：intentActionDescription=空 · actionLibraryRules=0',
      },
      {
        id: 'special',
        title: '特殊端口 · type16 / type11',
        detail: `离线视频 ${offlineRules.length} 条 / 参考图 ${referenceRules.length} 条（仅 S3）`,
        example: firstOfflineRule
          ? `例：offlineVideos[0]「${truncate(firstOfflineRule.trigger, 18)}」`
          : firstReferenceRule
            ? `例：referenceImageRules[0]「${truncate(firstReferenceRule.trigger, 18)}」`
            : '例：offlineVideos=0',
      },
    ],
    stageTitle: 'ARTC 主舞台',
    stageLine: '画面 + 声音',
    stageExample: `例：persona=${persona.name} · avatarLabel=${avatarLabel}`,
    timingNote: '动作先下发',
    timingLines: ['Vidu 动作渲染比声音慢', 'perform_action 返回即发 type9'],
    timingExample: '例：语音刚开口，动作已就位',
  };

  const fcSpecs: ArchitectureFcSpec[] = [
    {
      id: 'perform-action',
      name: 'perform_action',
      when: '每轮固定存在',
      example: actionExample,
      logic:
        '每轮必须且只能调用 1 次。intent 模式把动作描述作为工具描述生成本轮动作；library 模式命中动作库规则时按 rule_index 随机选 1 条。FC 返回后立即发 type9，不等语音。',
      viduTitle: 'type=9 动作',
      viduLines: [
        '动作描述或动作库随机动作',
        `Vidu 用 ${avatarLabel} 形象渲染动作`,
      ],
    },
    {
      id: 'play-offline-video',
      name: 'play_offline_video',
      when: `人设配了离线视频规则才注册；${offlineRules.length > 0 ? `已配置 ${offlineRules.length} 条` : '当前未配置'}`,
      example: firstOfflineRule
        ? `offlineVideos[0]「${firstOfflineRule.trigger}」→「${firstOfflineRule.fileName}」`
        : 'offlineVideos=0：不注册 play_offline_video，暂无规则可引用',
      logic:
        '按触发条件命中后，按 video_index 取视频签名地址播放整段离线视频；不占用动作，每轮动作仍可同时存在。',
      viduTitle: 'type=16 离线视频',
      viduLines: ['播放视频签名地址', '播完回到数字人画面'],
    },
    {
      id: 'trigger-reference-image',
      name: 'trigger_reference_image',
      when: `人设配了参考图规则才注册；仅 Vidu S3；${referenceRules.length > 0 ? `已配置 ${referenceRules.length} 条` : '当前未配置'}`,
      example: firstReferenceRule
        ? `referenceImageRules[0]「${firstReferenceRule.trigger}」→ ${firstReferenceRule.summary}`
        : 'referenceImageRules=0：不注册 trigger_reference_image，暂无规则可引用',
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

  return {
    personaId: persona.id,
    personaName: persona.name,
    personaUpdatedAt: persona.updatedAt,
    subtitle: `以 ${persona.name} 为例：人设内容实时读取人设库，中间 Omini 负责 instructions + FC 实现，右侧 Vidu 按人设形象渲染。`,
    personaCards,
    ominiRows,
    viduPanel,
    fcSpecs,
    mechanisms: MECHANISMS,
    startupSteps: ARCHITECTURE_STARTUP_STEPS,
    viduMessageTypes: ARCHITECTURE_VIDU_MESSAGE_TYPES,
    missingFields,
    avatarCoverUrl: avatar?.coverUrl,
  };
}
