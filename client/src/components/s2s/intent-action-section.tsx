import { Sparkles } from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Switch } from '@client/src/components/ui/switch';
import { Textarea } from '@client/src/components/ui/textarea';
import type { PersonaFormValues } from '@client/src/features/s2s/persona-schema';

interface IntentActionSectionProps {
  form: UseFormReturn<PersonaFormValues>;
  disabled: boolean;
}

export function IntentActionSection({
  form,
  disabled,
}: IntentActionSectionProps) {
  const enabled = form.watch('intentActionEnabled');

  return (
    <div className="space-y-3 rounded-md border border-border/70 bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[12px] font-medium">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            意图动作（function call）
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
            默认开启并已预填通用描述，可按需修改或关闭；开启且描述非空时才会注册 perform_action，关闭或描述为空时不会注册。
          </p>
        </div>
        <FormField
          control={form.control}
          name="intentActionEnabled"
          render={({ field }) => (
            <FormItem className="flex items-center gap-2 space-y-0">
              <FormLabel className="text-[12px] font-normal text-muted-foreground">
                开启
              </FormLabel>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={disabled}
                  aria-label="开启意图动作 function call"
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="intentActionDescription"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Function 描述</FormLabel>
            <FormControl>
              <Textarea
                {...field}
                rows={4}
                maxLength={2000}
                disabled={disabled}
                placeholder="例如：每次回复都评估是否配合一个可见的上半身动作；回复适合问候、强调、邀请、思考、惊喜、安慰、指向、比心、挥手、点头等动作时必须调用 perform_action，参数是一句 10 至 40 字的具体动作描述。"
                className="min-h-[120px] resize-y"
              />
            </FormControl>
            <FormDescription>
              这段文字会作为 perform_action 的工具描述和动作规则；{enabled ? '当前已开启' : '当前已关闭'}。每轮对话最多只执行一个动作类 function call。
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
