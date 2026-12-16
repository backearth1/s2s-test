import { z } from 'zod';

import type { S2SConfigView, UpdateS2SConfigRequest } from '@shared/api.interface';

const boundedNumber = (min: number, max: number, hint: string) =>
  z.string().refine((text) => {
    const value = Number(text);
    return text.trim() !== '' && Number.isFinite(value) && value >= min && value <= max;
  }, hint);

export const settingsSchema = z.object({
  viduApiKey: z.string().max(400),
  viduHost: z.string().min(1, '请填写 API 域名'),
  viduModel: z.string().min(1, '请填写模型'),
  qwenApiKey: z.string().max(400),
  qwenSite: z.enum(['qwencloud', 'aliyun']),
  qwenWorkspace: z.string(),
  qwenRegion: z.enum(['cn-beijing', 'ap-southeast-1']),
  qwenModel: z.string().min(1, '请填写模型'),
  qwenVoice: z.string().min(1, '请填写音色'),
  qwenTemperature: boundedNumber(0, 1.5, '请输入 0 到 1.5 之间的数值'),
  persona: z.string().max(12000, '人设不超过 12000 字'),
  actionEnabled: z.boolean(),
  actionMaxPerReply: z.enum(['0', '1', '2', '3', '4']),
  idleEnabled: z.boolean(),
  idleIntervalSec: boundedNumber(5, 120, '请输入 5 到 120 秒'),
  jitterMs: boundedNumber(0, 1500, '请输入 0 到 1500 毫秒'),
});

export type SettingsFormValues = z.input<typeof settingsSchema>;

export function toFormValues(config: S2SConfigView): SettingsFormValues {
  return {
    viduApiKey: '',
    viduHost: config.viduHost,
    viduModel: config.viduModel,
    qwenApiKey: '',
    qwenSite: config.qwenSite === 'aliyun' ? 'aliyun' : 'qwencloud',
    qwenWorkspace: config.qwenWorkspace,
    qwenRegion: config.qwenRegion === 'cn-beijing' ? 'cn-beijing' : 'ap-southeast-1',
    qwenModel: config.qwenModel,
    qwenVoice: config.qwenVoice,
    qwenTemperature: String(config.qwenTemperature),
    persona: config.persona,
    actionEnabled: config.actionEnabled,
    actionMaxPerReply: String(
      Math.min(4, Math.max(0, config.actionMaxPerReply)),
    ) as SettingsFormValues['actionMaxPerReply'],
    idleEnabled: config.idleEnabled,
    idleIntervalSec: String(config.idleIntervalSec),
    jitterMs: String(config.jitterMs),
  };
}

export function toUpdateRequest(values: SettingsFormValues): UpdateS2SConfigRequest {
  const request: UpdateS2SConfigRequest = {
    viduHost: values.viduHost.trim(),
    viduModel: values.viduModel.trim(),
    qwenSite: values.qwenSite,
    qwenWorkspace: values.qwenWorkspace.trim(),
    qwenRegion: values.qwenRegion,
    qwenModel: values.qwenModel.trim(),
    qwenVoice: values.qwenVoice.trim(),
    qwenTemperature: Number(values.qwenTemperature),
    persona: values.persona,
    actionEnabled: values.actionEnabled,
    actionMaxPerReply: Number(values.actionMaxPerReply),
    idleEnabled: values.idleEnabled,
    idleIntervalSec: Number(values.idleIntervalSec),
    jitterMs: Number(values.jitterMs),
  };
  if (values.viduApiKey.trim()) {
    request.viduApiKey = values.viduApiKey.trim();
  }
  if (values.qwenApiKey.trim()) {
    request.qwenApiKey = values.qwenApiKey.trim();
  }
  return request;
}
