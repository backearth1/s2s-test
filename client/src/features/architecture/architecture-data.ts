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
}

export interface ArchitectureMediaItem {
  id: string;
  kind: 'video' | 'image';
  url: string;
  thumbnailUrl?: string;
  label: string;
}

export interface ArchitectureNodeGroup {
  id: string;
  label: string;
  lines: string[];
  media: ArchitectureMediaItem[];
}

export interface ArchitecturePersonaCard {
  id: 'voice' | 'action' | 'special' | 'avatar';
  label: string;
  lines: string[];
  groups: ArchitectureNodeGroup[];
}

export interface ArchitectureOminiRow {
  id:
    | 'instructions'
    | 'perform-action'
    | 'play-offline-video'
    | 'trigger-reference-image';
  title: string;
  badge: string;
  lines: string[];
  groups: ArchitectureNodeGroup[];
}

export interface ArchitectureViduPort {
  id:
    | 'voice'
    | 'action-general'
    | 'action-library'
    | 'offline-video'
    | 'reference-image';
  title: string;
}

export interface ArchitectureViduGroup {
  id: 'voice' | 'action' | 'special';
  label: string;
  ports: ArchitectureViduPort[];
}

export interface ArchitectureViduPanel {
  groups: ArchitectureViduGroup[];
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
export const ARCHITECTURE_REPO_URL = 'https://github.com/backearth1/s2s-test';
export const ARCHITECTURE_TARGET_PERSONA_NAME = 'L2-Nancy';

export const ARCHITECTURE_INPUTS: ArchitectureInput[] = [
  { index: '①', title: '说话' },
  { index: '②', title: '打字' },
  { index: '③', title: '摄像头（可选）' },
];

export const ARCHITECTURE_STARTUP_STEPS: string[] = [
  '保存人设：形象图 + 人设文本 + 动作描述 + 特殊规则',
  '创建 Vidu 会话，带入选定形象',
  '浏览器连 Vidu 信令与 ARTC',
  'Omini 装配 instructions 与 tools（动作描述、动作库规则、特殊规则）',
  '开始对话：说什么、做什么、特殊情况怎么办同时生效',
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
      '人设里只写说什么、做什么、特殊情况怎么办；intentActionDescription、actionLibraryRules、tools 这些实现细节由 Omini 侧装配。',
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

interface ReferenceRuleView {
  trigger: string;
  summary: string;
  media: ArchitectureMediaItem[];
}

function buildReferenceRuleView(
  rule: S2SPersona['referenceImageRules'][number],
  ruleIndex: number,
  assets: S2SReferenceAsset[],
): ReferenceRuleView {
  const kind = S2S_REFERENCE_KIND_LABELS[rule.kind];
  const ids = rule.referenceImageIds ?? [];
  const matched = ids
    .map((id: string) =>
      assets.find((asset: S2SReferenceAsset) => asset.id === id),
    )
    .filter((asset): asset is S2SReferenceAsset => Boolean(asset));
  const first = matched[0];
  const count = Math.max(ids.length, matched.length);
  const userText = first?.userText?.trim();
  return {
    trigger: compactText(rule.triggerCondition) || '未填写触发条件',
    summary: `${kind} ${count} 张${userText ? `（${userText}）` : ''}`,
    media: matched.slice(0, 6).map((asset: S2SReferenceAsset) => ({
      id: `reference-${ruleIndex}-${asset.id}`,
      kind: 'image' as const,
      url: asset.previewUrl,
      thumbnailUrl: asset.previewUrl,
      label: asset.fileName,
    })),
  };
}

export function collectVideoUrls(model: ArchitectureModel): string[] {
  const urls = new Set<string>();
  model.personaCards.forEach((card: ArchitecturePersonaCard) => {
    card.groups.forEach((group: ArchitectureNodeGroup) => {
      group.media.forEach((item: ArchitectureMediaItem) => {
        if (item.kind === 'video' && item.url) {
          urls.add(item.url);
        }
      });
    });
  });
  return Array.from(urls);
}

export function applyVideoThumbnails(
  model: ArchitectureModel,
  thumbnails: Record<string, string>,
): ArchitectureModel {
  const applyMedia = (
    media: ArchitectureMediaItem[],
  ): ArchitectureMediaItem[] =>
    media.map((item: ArchitectureMediaItem) =>
      item.kind === 'video' && thumbnails[item.url]
        ? { ...item, thumbnailUrl: thumbnails[item.url] }
        : item,
    );
  return {
    ...model,
    personaCards: model.personaCards.map((card: ArchitecturePersonaCard) => ({
      ...card,
      groups: card.groups.map((group: ArchitectureNodeGroup) => ({
        ...group,
        media: applyMedia(group.media),
      })),
    })),
  };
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

  const actionRuleItems = (persona.actionLibraryRules ?? []).map((rule) => ({
    trigger: compactText(rule.triggerCondition) || '未填写触发条件',
    library:
      compactText(librariesById.get(rule.actionLibraryId)?.name) ||
      '未找到动作库',
  }));
  const offlineRules = (persona.offlineVideos ?? []).map(
    (video, videoIndex: number) => {
      const fileName = compactText(video.fileName) || '未命名视频';
      const videoUrl = compactText(video.videoUrl);
      return {
        trigger: compactText(video.triggerCondition) || '未填写触发条件',
        fileName,
        media: videoUrl
          ? [
              {
                id: `offline-video-${videoIndex}`,
                kind: 'video' as const,
                url: videoUrl,
                label: fileName,
              },
            ]
          : [],
      };
    },
  );
  const referenceRules = (persona.referenceImageRules ?? []).map(
    (rule, ruleIndex: number) =>
      buildReferenceRuleView(rule, ruleIndex, referenceAssets),
  );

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

  const voiceName = compactText(persona.voice) || '未配置';
  const voiceLines = [personaText || '未配置'];
  const generalActionLines = [actionText || '未配置'];
  const actionLibraryLines =
    actionRuleItems.length > 0
      ? actionRuleItems.map(
          (item, index: number) =>
            `触发「${item.trigger}」→「${item.library}」`,
        )
      : ['未配置'];
  const offlineLines =
    offlineRules.length > 0
      ? offlineRules.map(
          (rule, index: number) =>
            `触发「${rule.trigger}」→「${rule.fileName}」`,
        )
      : ['未配置'];
  const referenceLines =
    referenceRules.length > 0
      ? referenceRules.map(
          (rule, index: number) =>
            `触发「${rule.trigger}」→ ${rule.summary}`,
        )
      : ['未配置'];

  const actionExample = [
    actionText ? `intent「${actionText}」` : 'intentActionDescription=空',
    ...actionRuleItems.map(
      (item, index: number) =>
        `actionLibraryRules[${index}]「${item.trigger}」→「${item.library}」`,
    ),
  ].join('；');
  const offlineExample =
    offlineRules.length > 0
      ? offlineRules
          .map(
            (rule, index: number) =>
              `offlineVideos[${index}]「${rule.trigger}」→「${rule.fileName}」`,
          )
          .join('；')
      : 'offlineVideos=0';
  const referenceExample =
    referenceRules.length > 0
      ? referenceRules
          .map(
            (rule, index: number) =>
              `referenceImageRules[${index}]「${rule.trigger}」→ ${rule.summary}`,
          )
          .join('；')
      : 'referenceImageRules=0';

  const personaCards: ArchitecturePersonaCard[] = [
    {
      id: 'voice',
      label: '说什么',
      lines: voiceLines,
      groups: [],
    },
    {
      id: 'action',
      label: '做什么',
      lines: [],
      groups: [
        {
          id: 'action-general',
          label: '通用动作',
          lines: generalActionLines,
          media: [],
        },
        {
          id: 'action-library',
          label: '特殊动作库',
          lines: actionLibraryLines,
          media: [],
        },
      ],
    },
    {
      id: 'special',
      label: '特殊情况怎么办',
      lines: [],
      groups: [
        {
          id: 'offline-video',
          label: '离线视频',
          lines: offlineLines,
          media: offlineRules.flatMap(
            (rule) => rule.media,
          ),
        },
        {
          id: 'reference-image',
          label: '参考图',
          lines: referenceLines,
          media: referenceRules.flatMap(
            (rule) => rule.media,
          ),
        },
      ],
    },
    {
      id: 'avatar',
      label: '形象图',
      lines: [],
      groups: [],
    },
  ];

  const ominiRows: ArchitectureOminiRow[] = [
    {
      id: 'instructions',
      title: 'instructions ← 人设文本',
      badge: '说什么',
      lines: [`instructions：${personaText || '未配置'}`],
      groups: [],
    },
    {
      id: 'perform-action',
      title: 'perform_action',
      badge: '做什么',
      lines: [],
      groups: [
        {
          id: 'action-general',
          label: '通用动作',
          lines: [
            actionText ? `intent：${actionText}` : 'intent：未配置',
          ],
          media: [],
        },
        {
          id: 'action-library',
          label: '特殊动作库',
          lines:
            actionRuleItems.length > 0
              ? actionRuleItems.map(
                  (item, index: number) =>
                    `library[${index}]：触发「${item.trigger}」→「${item.library}」`,
                )
              : ['library：未配置'],
          media: [],
        },
      ],
    },
    {
      id: 'play-offline-video',
      title: 'play_offline_video',
      badge: '特殊情况怎么办 · 离线视频',
      lines:
        offlineRules.length > 0
          ? offlineRules.map(
              (rule, index: number) =>
                `offlineVideos[${index}]：触发「${rule.trigger}」→「${rule.fileName}」`,
            )
          : ['offlineVideos：未配置'],
      groups: [],
    },
    {
      id: 'trigger-reference-image',
      title: 'trigger_reference_image',
      badge: '特殊情况怎么办 · 参考图',
      lines:
        referenceRules.length > 0
          ? referenceRules.map(
              (rule, index: number) =>
                `referenceImageRules[${index}]：触发「${rule.trigger}」→ ${rule.summary}`,
            )
          : ['referenceImageRules：未配置'],
      groups: [],
    },
  ];

  const viduPanel: ArchitectureViduPanel = {
    groups: [
      {
        id: 'voice',
        label: '说什么',
        ports: [{ id: 'voice', title: '语音端口 · PCM' }],
      },
      {
        id: 'action',
        label: '做什么',
        ports: [
          { id: 'action-general', title: '通用动作 · type9' },
          { id: 'action-library', title: '特殊动作库 · type9' },
        ],
      },
      {
        id: 'special',
        label: '特殊情况怎么办',
        ports: [
          { id: 'offline-video', title: '离线视频 · type16' },
          { id: 'reference-image', title: '参考图 · type11' },
        ],
      },
    ],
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
      example: offlineExample,
      logic:
        '按触发条件命中后，按 video_index 取视频签名地址播放整段离线视频；不占用动作，每轮动作仍可同时存在。',
      viduTitle: 'type=16 离线视频',
      viduLines: ['播放视频签名地址', '播完回到数字人画面'],
    },
    {
      id: 'trigger-reference-image',
      name: 'trigger_reference_image',
      when: `人设配了参考图规则才注册；仅 Vidu S3；${referenceRules.length > 0 ? `已配置 ${referenceRules.length} 条` : '当前未配置'}`,
      example: referenceExample,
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
