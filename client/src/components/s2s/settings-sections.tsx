import { useWatch, type Control } from 'react-hook-form';
import {
  Activity,
  AudioLines,
  KeyRound,
  MessageSquare,
  Radio,
  SlidersHorizontal,
} from 'lucide-react';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Switch } from '@client/src/components/ui/switch';
import {
  QWEN_MODELS,
  S2S_IDLE_MOTION_SOURCES,
  S2S_IDLE_MOTION_SOURCE_LABELS,
} from '@shared/api.interface';
import type { SettingsFormValues } from '@client/src/features/s2s/settings-schema';

interface SectionProps {
  control: Control<SettingsFormValues>;
  viduKeyConfigured: boolean;
  qwenKeyConfigured: boolean;
  viduKeyOwn?: boolean;
  qwenKeyOwn?: boolean;
  llmKeyConfigured?: boolean;
  llmKeyOwn?: boolean;
  minimaxKeyConfigured?: boolean;
  minimaxKeyOwn?: boolean;
}

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof KeyRound;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
        <h2 className="text-[14px] font-medium">{title}</h2>
      </div>
      <p className="mt-1 text-[12px] text-muted-foreground">{description}</p>
    </div>
  );
}

export function ViduSettingsSection({
  control,
  viduKeyConfigured,
  viduKeyOwn = false,
}: SectionProps) {
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={KeyRound}
        title="Vidu 数字人"
        description="创建组件版会话、获取 ARTC 拉流凭证与浏览器喂流密钥；60 秒无交互会自动断开。"
      />
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          control={control}
          name="viduApiKey"
          render={({ field }) => (
            <FormItem className="md:col-span-2">
              <FormLabel>API Key</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="off"
                  placeholder={
                    viduKeyOwn
                      ? '已保存自己的 Key，留空保持不变'
                      : viduKeyConfigured
                        ? '使用默认 Key，可填入自己的 Key'
                        : 'vda_…'
                  }
                  {...field}
                />
              </FormControl>
              <FormDescription>
                {viduKeyOwn
                  ? '当前使用你保存的 Key；可在右侧凭证状态中恢复默认 Key。'
                  : viduKeyConfigured
                    ? '当前使用默认 Key；填入后只覆盖你自己的 Key，不影响其他用户。'
                    : 'Vidu 控制台的 API Key，只保存在服务端。'}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="viduHost"
          render={({ field }) => (
            <FormItem>
              <FormLabel>API 域名</FormLabel>
              <FormControl>
                <Input placeholder="api.vidu.cn" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </section>
  );
}

export function QwenSettingsSection({
  control,
  qwenKeyConfigured,
  qwenKeyOwn = false,
}: SectionProps) {
  const site = useWatch({ control, name: 'qwenSite' });
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={Radio}
        title="Qwen-Omni Realtime"
        description="海外 QwenCloud 仅需 API Key；阿里云百炼需要业务空间。服务端只代理 SDP，密钥不下发。"
      />
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          control={control}
          name="qwenSite"
          render={({ field }) => (
            <FormItem className="md:col-span-2">
              <FormLabel>接入站点</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="选择站点" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="qwencloud">
                    QwenCloud 国际站（无需业务空间）
                  </SelectItem>
                  <SelectItem value="aliyun">
                    阿里云百炼（需业务空间 ID）
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                海外 Key 选 QwenCloud，可直接使用 qwen3.5-omni-flash-realtime。
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="qwenApiKey"
          render={({ field }) => (
            <FormItem className="md:col-span-2">
              <FormLabel>
                {site === 'qwencloud' ? 'QwenCloud API Key' : 'DashScope API Key'}
              </FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="off"
                  placeholder={
                    qwenKeyOwn
                      ? '已保存自己的 Key，留空保持不变'
                      : qwenKeyConfigured
                        ? '使用默认 Key，可填入自己的 Key'
                        : 'sk-…'
                  }
                  {...field}
                />
              </FormControl>
              <FormDescription>
                {qwenKeyOwn
                  ? '当前使用你保存的 Key；可在右侧凭证状态中恢复默认 Key。'
                  : qwenKeyConfigured
                    ? '当前使用默认 Key；填入后只覆盖你自己的 Key，不影响其他用户。'
                    : site === 'qwencloud'
                      ? 'QwenCloud 控制台创建的新加坡/国际站 Key，与地域保持一致。'
                      : '阿里云百炼控制台创建，地域与业务空间需要和下方一致。'}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="qwenWorkspace"
          render={({ field }) => (
            <FormItem>
              <FormLabel>业务空间 ID</FormLabel>
              <FormControl>
                <Input
                  placeholder="例如 llm-xxxxxxxx"
                  disabled={site === 'qwencloud'}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                {site === 'qwencloud'
                  ? 'QwenCloud 站点不需要业务空间，此项忽略。'
                  : '阿里云百炼控制台的业务空间 ID，必填。'}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="qwenRegion"
          render={({ field }) => (
            <FormItem>
              <FormLabel>地域</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="选择地域" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="ap-southeast-1">新加坡 ap-southeast-1</SelectItem>
                  <SelectItem value="cn-beijing">北京 cn-beijing</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="qwenModel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>实时模型</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="选择模型" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {QWEN_MODELS.map((model) => (
                    <SelectItem key={model} value={model}>
                      {model}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="qwenTemperature"
          render={({ field }) => (
            <FormItem>
              <FormLabel>温度</FormLabel>
              <FormControl>
                <Input inputMode="decimal" placeholder="0.4" {...field} />
              </FormControl>
              <FormDescription>越低越稳定，默认 0.4。</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </section>
  );
}

export function LlmSettingsSection({
  control,
  llmKeyConfigured = false,
  llmKeyOwn = false,
}: SectionProps) {
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={MessageSquare}
        title="LLM 对话"
        description={'LLM+TTS 引擎的文字对话模型，使用 OpenAI 兼容接口；请求固定使用 reasoning_effort:"none" 关闭推理，密钥不下发。'}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          control={control}
          name="llmApiKey"
          render={({ field }) => (
            <FormItem className="md:col-span-2">
              <FormLabel>API Key</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="off"
                  placeholder={
                    llmKeyOwn
                      ? '已保存自己的 Key，留空保持不变'
                      : llmKeyConfigured
                        ? '使用默认 Key，可填入自己的 Key'
                        : 'sk-…'
                  }
                  {...field}
                />
              </FormControl>
              <FormDescription>
                {llmKeyOwn
                  ? '当前使用你保存的 Key；可在右侧凭证状态中恢复默认 Key。'
                  : llmKeyConfigured
                    ? '当前使用默认 Key；填入后只覆盖你自己的 Key，不影响其他用户。'
                    : '只保存在服务端，页面不回显明文；留空保持不变。'}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="llmBaseUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>API 地址</FormLabel>
              <FormControl>
                <Input placeholder="https://api.abliteration.ai/v1" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="llmModel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>模型名称</FormLabel>
              <FormControl>
                <Input placeholder="abliterated-model" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </section>
  );
}

export function MinimaxTtsSettingsSection({
  control,
  minimaxKeyConfigured = false,
  minimaxKeyOwn = false,
}: SectionProps) {
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={AudioLines}
        title="MiniMax TTS"
        description="LLM+TTS 引擎把模型回复合成为语音驱动数字人；音色由人设里的 MiniMax TTS 音色 ID 决定，密钥不下发。"
      />
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          control={control}
          name="minimaxApiKey"
          render={({ field }) => (
            <FormItem className="md:col-span-2">
              <FormLabel>API Key</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="off"
                  placeholder={
                    minimaxKeyOwn
                      ? '已保存自己的 Key，留空保持不变'
                      : minimaxKeyConfigured
                        ? '使用默认 Key，可填入自己的 Key'
                        : 'sk-…'
                  }
                  {...field}
                />
              </FormControl>
              <FormDescription>
                {minimaxKeyOwn
                  ? '当前使用你保存的 Key；可在右侧凭证状态中恢复默认 Key。'
                  : minimaxKeyConfigured
                    ? '当前使用默认 Key；填入后只覆盖你自己的 Key，不影响其他用户。'
                    : '只保存在服务端，页面不回显明文；留空保持不变。'}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="minimaxBaseUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>API 地址</FormLabel>
              <FormControl>
                <Input placeholder="https://api.minimax.cn/v1" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="minimaxTtsModel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>TTS 模型</FormLabel>
              <FormControl>
                <Input placeholder="speech-2.8-turbo" {...field} />
              </FormControl>
              <FormDescription>
                默认 speech-2.8-turbo；音色由人设里的 MiniMax TTS 音色 ID 决定。
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </section>
  );
}

export function IdleMotionSettingsSection({ control }: SectionProps) {
  const enabled = useWatch({ control, name: 'idleMotionEnabled' });
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={Activity}
        title="空闲动作"
        description="动作清单由人设库维护；这里统一控制空闲动作开关与调度，保存后在下一场会话生效。人设有自定义清单时使用 custom 动作库，留空使用平台默认动作库。"
      />
      <div className="space-y-4">
        <FormField
          control={control}
          name="idleMotionEnabled"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between gap-4 rounded-md border border-border/70 bg-muted/20 px-3.5 py-3">
              <div className="space-y-1">
                <FormLabel>启用空闲动作</FormLabel>
                <FormDescription>
                  关闭后创建会话时下发 idle_motion.enabled=false，数字人不会自动执行空闲动作。
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  aria-label="启用空闲动作"
                />
              </FormControl>
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="idleMotionSource"
          render={({ field }) => (
            <FormItem>
              <FormLabel>动作库来源</FormLabel>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={!enabled}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="选择动作库来源" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {S2S_IDLE_MOTION_SOURCES.map((source) => (
                    <SelectItem key={source} value={source}>
                      {S2S_IDLE_MOTION_SOURCE_LABELS[source]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>
                custom 只用该人设的动作清单；mixed 合并平台默认动作；人设清单为空时自动回落平台默认。
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            control={control}
            name="idleMotionInterval"
            render={({ field }) => (
              <FormItem>
                <FormLabel>两次动作间隔（秒）</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    disabled={!enabled}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  idle_motion.scheduling.motion_interval，范围 5~60，默认 10。
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="idleMotionRestAfter"
            render={({ field }) => (
              <FormItem>
                <FormLabel>动作后休息（秒）</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    disabled={!enabled}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  idle_motion.scheduling.rest_after_motion，范围 1~60，默认 5。
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>
    </section>
  );
}

export function ActionSettingsSection({ control }: SectionProps) {
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={SlidersHorizontal}
        title="动作与缓冲"
        description="意图动作是否注册 perform_action 由人设里的开关和描述控制；每轮对话最多触发 1 个动作类 function call（意图动作 / 动作库 / 离线视频 / 参考图共用）。"
      />
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            control={control}
            name="actionMaxPerReply"
            render={({ field }) => (
              <FormItem>
                <FormLabel>每轮动作 function 上限</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="0">0 次（不注册意图动作）</SelectItem>
                    <SelectItem value="1">1 次</SelectItem>
                  </SelectContent>
                </Select>
                <FormDescription>
                  多个动作类工具同时命中时，只执行最先成功的一个。
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="jitterMs"
            render={({ field }) => (
              <FormItem>
                <FormLabel>句首抖动缓冲（毫秒）</FormLabel>
                <FormControl>
                  <Input inputMode="numeric" {...field} />
                </FormControl>
                <FormDescription>默认 400，网络抖动时可调大。</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
      </div>
    </section>
  );
}
