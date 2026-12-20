import { z } from 'zod';

import { S2S_IDLE_MOTION_SOURCES } from '@shared/api.interface';
import type {
  S2SConfigView,
  UpdateS2SConfigRequest,
} from '@shared/api.interface';

const boundedNumber = (min: number, max: number, hint: string) =>
  z.string().refine((text) => {
    const value = Number(text);
    return text.trim() !== '' && Number.isFinite(value) && value >= min && value <= max;
  }, hint);

export const settingsSchema = z.object({
  viduApiKey: z.string().max(400),
  viduHost: z.string().min(1, '请填写 API 域名'),
  qwenApiKey: z.string().max(400),
  llmApiKey: z.string().max(400),
  llmBaseUrl: z
    .string()
    .trim()
    .min(1, '请填写 API 地址')
    .max(240, '最多 240 个字符'),
  llmModel: z
    .string()
    .trim()
    .min(1, '请填写模型名称')
    .max(120, '最多 120 个字符'),
  minimaxApiKey: z.string().max(400),
  minimaxBaseUrl: z
    .string()
    .trim()
    .min(1, '请填写 API 地址')
    .max(240, '最多 240 个字符'),
  minimaxTtsModel: z
    .string()
    .trim()
    .min(1, '请填写 TTS 模型')
    .max(120, '最多 120 个字符'),
  qwenSite: z.enum(['qwencloud', 'aliyun']),
  qwenWorkspace: z.string(),
  qwenRegion: z.enum(['cn-beijing', 'ap-southeast-1']),
  qwenModel: z.string().min(1, '请填写模型'),
  qwenVoice: z.string().min(1, '请填写音色'),
  qwenTemperature: boundedNumber(0, 1.5, '请输入 0 到 1.5 之间的数值'),
  actionMaxPerReply: z.enum(['0', '1']),
  idleMotionEnabled: z.boolean(),
  idleMotionSource: z.enum(S2S_IDLE_MOTION_SOURCES),
  idleMotionInterval: boundedNumber(5, 60, '请输入 5 到 60 秒'),
  idleMotionRestAfter: boundedNumber(1, 60, '请输入 1 到 60 秒'),
  jitterMs: boundedNumber(0, 1500, '请输入 0 到 1500 毫秒'),
});

export type SettingsFormValues = z.input<typeof settingsSchema>;

export function toFormValues(config: S2SConfigView): SettingsFormValues {
  return {
    viduApiKey: '',
    viduHost: config.viduHost,
    qwenApiKey: '',
    llmApiKey: '',
    llmBaseUrl: config.llmBaseUrl,
    llmModel: config.llmModel,
    minimaxApiKey: '',
    minimaxBaseUrl: config.minimaxBaseUrl,
    minimaxTtsModel: config.minimaxTtsModel,
    qwenSite: config.qwenSite === 'aliyun' ? 'aliyun' : 'qwencloud',
    qwenWorkspace: config.qwenWorkspace,
    qwenRegion: config.qwenRegion === 'cn-beijing' ? 'cn-beijing' : 'ap-southeast-1',
    qwenModel: config.qwenModel,
    qwenVoice: config.qwenVoice,
    qwenTemperature: String(config.qwenTemperature),
    actionMaxPerReply: String(
      Math.min(1, Math.max(0, config.actionMaxPerReply)),
    ) as SettingsFormValues['actionMaxPerReply'],
    idleMotionEnabled: config.idleMotionEnabled,
    idleMotionSource: S2S_IDLE_MOTION_SOURCES.includes(config.idleMotionSource)
      ? config.idleMotionSource
      : 'custom',
    idleMotionInterval: String(config.idleMotionInterval),
    idleMotionRestAfter: String(config.idleMotionRestAfter),
    jitterMs: String(config.jitterMs),
  };
}

export function toUpdateRequest(values: SettingsFormValues): UpdateS2SConfigRequest {
  const request: UpdateS2SConfigRequest = {
    viduHost: values.viduHost.trim(),
    llmBaseUrl: values.llmBaseUrl.trim(),
    llmModel: values.llmModel.trim(),
    minimaxBaseUrl: values.minimaxBaseUrl.trim(),
    minimaxTtsModel: values.minimaxTtsModel.trim(),
    qwenSite: values.qwenSite,
    qwenWorkspace: values.qwenWorkspace.trim(),
    qwenRegion: values.qwenRegion,
    qwenModel: values.qwenModel.trim(),
    qwenVoice: values.qwenVoice.trim(),
    qwenTemperature: Number(values.qwenTemperature),
    actionMaxPerReply: Number(values.actionMaxPerReply),
    idleMotionEnabled: values.idleMotionEnabled,
    idleMotionSource: values.idleMotionSource,
    idleMotionInterval: Number(values.idleMotionInterval),
    idleMotionRestAfter: Number(values.idleMotionRestAfter),
    jitterMs: Number(values.jitterMs),
  };
  if (values.viduApiKey.trim()) {
    request.viduApiKey = values.viduApiKey.trim();
  }
  if (values.qwenApiKey.trim()) {
    request.qwenApiKey = values.qwenApiKey.trim();
  }
  if (values.llmApiKey.trim()) {
    request.llmApiKey = values.llmApiKey.trim();
  }
  if (values.minimaxApiKey.trim()) {
    request.minimaxApiKey = values.minimaxApiKey.trim();
  }
  return request;
}
