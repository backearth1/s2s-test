import { z } from 'zod';

import {
  S2S_DEFAULT_INTENT_ACTION_DESCRIPTION,
  S2S_DEFAULT_INTENT_ACTION_ENABLED,
  S2S_REFERENCE_KINDS,
  isS2SReferenceKind,
} from '@shared/api.interface';
import type {
  S2SPersona,
  S2SPersonaActionLibraryRule,
  S2SPersonaOfflineVideo,
  S2SPersonaReferenceRule,
} from '@shared/api.interface';

export const personaOfflineVideoSchema = z.object({
  localId: z.string(),
  triggerCondition: z
    .string()
    .trim()
    .min(1, '请输入触发条件')
    .max(1000, '最多 1000 个字符'),
  bucketId: z.string().max(200),
  filePath: z.string().max(1000),
  fileName: z
    .string()
    .min(1, '请上传离线视频')
    .max(255, '文件名最多 255 个字符'),
});

export const personaActionLibraryRuleSchema = z.object({
  localId: z.string(),
  triggerCondition: z
    .string()
    .trim()
    .min(1, '请输入触发条件')
    .max(1000, '最多 1000 个字符'),
  actionLibraryId: z.string().min(1, '请选择动作库'),
});

export const personaReferenceRuleSchema = z.object({
  localId: z.string(),
  triggerCondition: z
    .string()
    .trim()
    .min(1, '请输入触发条件')
    .max(1000, '最多 1000 个字符'),
  kind: z.enum(S2S_REFERENCE_KINDS),
  referenceImageIds: z
    .array(z.string().min(1))
    .min(1, '请选择参考图')
    .max(30, '最多选择 30 张参考图'),
}).refine(
  (rule) => rule.kind !== 'object' || rule.referenceImageIds.length <= 1,
  {
    message: '手持物品只能选择一张参考图',
    path: ['referenceImageIds'],
  },
);

export const IDLE_MOTION_MAX_COUNT = 50;
export const IDLE_MOTION_MAX_LENGTH = 200;

export function parseIdleMotionLines(text: string): string[] {
  return text
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export const personaSchema = z.object({
  name: z.string().trim().min(1, '请输入人设名称').max(80, '最多 80 个字符'),
  avatarId: z.string().min(1, '请选择形象'),
  avatarLabel: z.string().max(120),
  voice: z.string().min(1, '请选择音色').max(64),
  minimaxVoiceId: z.string().trim().max(200, '最多 200 个字符'),
  idleMotionsText: z
    .string()
    .max(12000, '最多 12000 个字符')
    .refine(
      (text) => parseIdleMotionLines(text).length <= IDLE_MOTION_MAX_COUNT,
      `最多 ${IDLE_MOTION_MAX_COUNT} 条空闲动作`,
    )
    .refine(
      (text) =>
        parseIdleMotionLines(text).every(
          (line) => line.length <= IDLE_MOTION_MAX_LENGTH,
        ),
      `每条空闲动作最多 ${IDLE_MOTION_MAX_LENGTH} 个字符`,
    ),
  persona: z
    .string()
    .trim()
    .min(1, '请输入人设文本')
    .max(12000, '最多 12000 个字符'),
  intentActionEnabled: z.boolean().optional(),
  intentActionDescription: z
    .string()
    .trim()
    .max(2000, '最多 2000 个字符'),
  offlineVideos: z.array(personaOfflineVideoSchema),
  actionLibraryRules: z.array(personaActionLibraryRuleSchema),
  referenceImageRules: z.array(personaReferenceRuleSchema),
}).refine(
  (values) =>
    values.intentActionEnabled === false ||
    values.intentActionDescription.length > 0,
  {
    message: '请填写 Function 描述',
    path: ['intentActionDescription'],
  },
).refine(
  (values) =>
    values.actionLibraryRules.length === 0 ||
    (values.intentActionEnabled !== false &&
      values.intentActionDescription.trim().length > 0),
  {
    message: '配置动作库规则时必须开启动作 FC 并填写描述',
    path: ['actionLibraryRules'],
  },
);

export type PersonaOfflineVideoFormValues = z.infer<
  typeof personaOfflineVideoSchema
>;
export type PersonaActionLibraryRuleFormValues = z.infer<
  typeof personaActionLibraryRuleSchema
>;
export type PersonaReferenceRuleFormValues = z.infer<
  typeof personaReferenceRuleSchema
>;
export type PersonaFormValues = z.infer<typeof personaSchema>;

export function createVideoLocalId(): string {
  return `video-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function createActionLibraryRuleLocalId(): string {
  return `action-rule-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function createReferenceRuleLocalId(): string {
  return `reference-rule-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function toOfflineVideoFormValue(
  video: S2SPersonaOfflineVideo,
): PersonaOfflineVideoFormValues {
  return {
    localId: createVideoLocalId(),
    triggerCondition: video.triggerCondition,
    bucketId: video.bucketId,
    filePath: video.filePath,
    fileName: video.fileName,
  };
}

function toActionLibraryRuleFormValue(
  rule: S2SPersonaActionLibraryRule,
): PersonaActionLibraryRuleFormValues {
  return {
    localId: createActionLibraryRuleLocalId(),
    triggerCondition: rule.triggerCondition,
    actionLibraryId: rule.actionLibraryId,
  };
}

function toReferenceRuleFormValue(
  rule: S2SPersonaReferenceRule,
): PersonaReferenceRuleFormValues {
  return {
    localId: createReferenceRuleLocalId(),
    triggerCondition: rule.triggerCondition,
    kind: isS2SReferenceKind(rule.kind) ? rule.kind : 'object',
    referenceImageIds: Array.isArray(rule.referenceImageIds)
      ? rule.referenceImageIds
      : [],
  };
}

export const emptyPersonaForm: PersonaFormValues = {
  name: '',
  avatarId: '',
  avatarLabel: '',
  voice: 'Tina',
  minimaxVoiceId: '',
  idleMotionsText: '',
  persona: '',
  intentActionEnabled: S2S_DEFAULT_INTENT_ACTION_ENABLED,
  intentActionDescription: S2S_DEFAULT_INTENT_ACTION_DESCRIPTION,
  offlineVideos: [],
  actionLibraryRules: [],
  referenceImageRules: [],
};

export function toPersonaFormValues(
  persona: S2SPersona | null,
): PersonaFormValues {
  if (!persona) {
    return {
      ...emptyPersonaForm,
      offlineVideos: [],
      actionLibraryRules: [],
      referenceImageRules: [],
    };
  }
  return {
    name: persona.name,
    avatarId: persona.avatarId,
    avatarLabel: persona.avatarLabel,
    voice: persona.voice,
    minimaxVoiceId: persona.minimaxVoiceId ?? '',
    idleMotionsText: (persona.idleMotions ?? []).join('\n'),
    persona: persona.persona,
    intentActionEnabled: true,
    intentActionDescription:
      persona.intentActionDescription ?? S2S_DEFAULT_INTENT_ACTION_DESCRIPTION,
    offlineVideos: persona.offlineVideos.map(toOfflineVideoFormValue),
    actionLibraryRules: (persona.actionLibraryRules ?? []).map(
      toActionLibraryRuleFormValue,
    ),
    referenceImageRules: (persona.referenceImageRules ?? []).map(
      toReferenceRuleFormValue,
    ),
  };
}
