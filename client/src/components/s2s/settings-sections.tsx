import { useWatch, type Control } from 'react-hook-form';
import { KeyRound, Radio, SlidersHorizontal } from 'lucide-react';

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
import { Textarea } from '@client/src/components/ui/textarea';
import { QWEN_MODELS, QWEN_VOICE_SUGGESTIONS } from '@shared/api.interface';
import type { SettingsFormValues } from '@client/src/features/s2s/settings-schema';

interface SectionProps {
  control: Control<SettingsFormValues>;
  viduKeyConfigured: boolean;
  qwenKeyConfigured: boolean;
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
}: SectionProps) {
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={KeyRound}
        title="Vidu 数字人"
        description="创建组件版会话、获取 ARTC 拉流凭证与浏览器喂流密钥。"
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
                  placeholder={viduKeyConfigured ? '已保存，留空保持不变' : 'vda_…'}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Vidu 控制台的 API Key，只保存在服务端。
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
        <FormField
          control={control}
          name="viduModel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>数字人模型</FormLabel>
              <FormControl>
                <Input placeholder="vidu-s3" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </section>
  );
}

export function QwenSettingsSection({ control, qwenKeyConfigured }: SectionProps) {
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
                  placeholder={qwenKeyConfigured ? '已保存，留空保持不变' : 'sk-…'}
                  {...field}
                />
              </FormControl>
              <FormDescription>
                {site === 'qwencloud'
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
          name="qwenVoice"
          render={({ field }) => (
            <FormItem>
              <FormLabel>音色</FormLabel>
              <FormControl>
                <Input placeholder="Tina" {...field} />
              </FormControl>
              <FormDescription>
                常用：{QWEN_VOICE_SUGGESTIONS.join(' / ')}
              </FormDescription>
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

export function PersonaSettingsSection({ control }: SectionProps) {
  return (
    <section className="panel rounded-lg p-5">
      <SectionHeader
        icon={SlidersHorizontal}
        title="人设与动作"
        description="人设会在每场会话开始时注入；动作通过 perform_action 下发到数字人。"
      />
      <div className="space-y-4">
        <FormField
          control={control}
          name="persona"
          render={({ field }) => (
            <FormItem>
              <FormLabel>默认人设</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="留空使用内置人设：亲切、口语化、每次 1 至 2 句。"
                  className="min-h-[150px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            control={control}
            name="actionEnabled"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-4 rounded-md border border-border/70 px-3 py-2.5">
                <div>
                  <FormLabel>允许模型触发动作</FormLabel>
                  <FormDescription className="mt-1">
                    开启后注入 perform_action 工具。
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="actionMaxPerReply"
            render={({ field }) => (
              <FormItem>
                <FormLabel>每轮动作上限</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {['0', '1', '2', '3', '4'].map((value) => (
                      <SelectItem key={value} value={value}>
                        {value} 次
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
            name="idleEnabled"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-4 rounded-md border border-border/70 px-3 py-2.5">
                <div>
                  <FormLabel>静默小动作</FormLabel>
                  <FormDescription className="mt-1">
                    无人说话时由数字人自行做小动作。
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="idleIntervalSec"
            render={({ field }) => (
              <FormItem>
                <FormLabel>静默动作间隔（秒）</FormLabel>
                <FormControl>
                  <Input inputMode="numeric" {...field} />
                </FormControl>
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
