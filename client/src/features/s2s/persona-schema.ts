import { z } from 'zod';

import type { S2SPersona } from '@shared/api.interface';

export const personaSchema = z.object({
  name: z.string().trim().min(1, '请输入人设名称').max(80, '最多 80 个字符'),
  avatarId: z.string().min(1, '请选择形象'),
  avatarLabel: z.string().max(120),
  voice: z.string().min(1, '请选择音色').max(64),
  persona: z
    .string()
    .trim()
    .min(1, '请输入人设文本')
    .max(12000, '最多 12000 个字符'),
  triggerCondition: z.string().trim().max(1000, '最多 1000 个字符'),
});

export type PersonaFormValues = z.infer<typeof personaSchema>;

export const emptyPersonaForm: PersonaFormValues = {
  name: '',
  avatarId: '',
  avatarLabel: '',
  voice: 'Tina',
  persona: '',
  triggerCondition: '',
};

export function toPersonaFormValues(
  persona: S2SPersona | null,
): PersonaFormValues {
  if (!persona) {
    return { ...emptyPersonaForm };
  }
  return {
    name: persona.name,
    avatarId: persona.avatarId,
    avatarLabel: persona.avatarLabel,
    voice: persona.voice,
    persona: persona.persona,
    triggerCondition: persona.triggerCondition,
  };
}
