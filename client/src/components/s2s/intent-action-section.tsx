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
  return (
    <div className="space-y-3 rounded-md border border-border/70 bg-muted/20 p-3.5">
      <div>
        <div className="flex items-center gap-1.5 text-[12px] font-medium">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          动作 FC（perform_action）
        </div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
          每轮对话必须且只能调用一次 perform_action；普通回复用 intent 模式生成动作，命中动作库规则时用 library 模式随机下发。
        </p>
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
                placeholder="例如：每次回复都必须调用 perform_action，普通回复用 mode=intent，参数是一句 10 至 40 字的具体动作描述；命中动作库规则时用 mode=library 和 rule_index。"
                className="min-h-[120px] resize-y"
              />
            </FormControl>
            <FormDescription>
              这段文字会作为 perform_action 的工具描述和 intent 模式动作规则；动作库规则作为同一 FC 的 library 模式。每轮必须且只能调用一次。
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
