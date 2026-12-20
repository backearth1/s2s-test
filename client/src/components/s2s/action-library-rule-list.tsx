import { Layers, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';

import { Button } from '@client/src/components/ui/button';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Textarea } from '@client/src/components/ui/textarea';
import {
  createActionLibraryRuleLocalId,
  type PersonaFormValues,
} from '@client/src/features/s2s/persona-schema';
import type { S2SActionLibrary } from '@shared/api.interface';

interface ActionLibraryRuleListProps {
  form: UseFormReturn<PersonaFormValues>;
  libraries: S2SActionLibrary[];
  librariesLoading: boolean;
  librariesError: boolean;
  disabled: boolean;
}

export function ActionLibraryRuleList({
  form,
  libraries,
  librariesLoading,
  librariesError,
  disabled,
}: ActionLibraryRuleListProps) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'actionLibraryRules',
  });
  const rules = form.watch('actionLibraryRules');

  const handleAdd = (): void => {
    append({
      localId: createActionLibraryRuleLocalId(),
      triggerCondition: '',
      actionLibraryId: '',
    });
  };

  return (
    <div className="space-y-3 rounded-md border border-border/70 bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[12px] font-medium">
            <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            动作库触发
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
            可配置多组「触发条件 + 动作库」。用户问题命中任意一条时，Qwen 会在同一个
            perform_action 里使用 mode="library" 和 rule_index，从对应动作库中随机下发一条动作。
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          disabled={disabled || librariesLoading || libraries.length === 0}
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          添加动作库规则
        </Button>
      </div>

      {librariesLoading ? (
        <p className="text-[11px] text-muted-foreground">正在读取动作库…</p>
      ) : null}
      {librariesError ? (
        <p className="text-[11px] text-status-live">
          动作库读取失败，请稍后重试或先到「动作库测试」检查。
        </p>
      ) : null}
      {!librariesLoading && !librariesError && libraries.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/70 px-3 py-2.5 text-[11px] text-muted-foreground">
          还没有动作库，请先到左侧「动作库测试」创建动作库并添加动作。
        </p>
      ) : null}

      {fields.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/70 px-3 py-4 text-center text-[11px] text-muted-foreground">
          还没有动作库触发规则，点击右上角「添加动作库规则」新增。
        </p>
      ) : null}

      {fields.map((field, index) => {
        const value = rules[index];
        const selectedLibrary = libraries.find(
          (library) => library.id === value?.actionLibraryId,
        );
        const missingLibrary = Boolean(
          value?.actionLibraryId && !selectedLibrary && !librariesLoading,
        );
        const emptyLibrary = Boolean(
          selectedLibrary && selectedLibrary.actionCount === 0,
        );

        return (
          <div
            key={field.id}
            className="space-y-3 rounded-md border border-border/70 bg-background/50 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-medium text-muted-foreground">
                动作库规则 {index + 1}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label={`删除动作库规则 ${index + 1}`}
                onClick={() => remove(index)}
                disabled={disabled}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>

            <FormField
              control={form.control}
              name={`actionLibraryRules.${index}.triggerCondition`}
              render={({ field: triggerField }) => (
                <FormItem>
                  <FormLabel>
                    触发条件
                    <span
                      aria-hidden="true"
                      className="ml-0.5 text-destructive"
                    >
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...triggerField}
                      rows={2}
                      maxLength={1000}
                      placeholder="例如：当用户说“打个招呼”或“欢迎一下”时"
                      className="min-h-[64px] resize-y"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name={`actionLibraryRules.${index}.actionLibraryId`}
              render={({ field: libraryField }) => (
                <FormItem>
                  <FormLabel>
                    动作库
                    <span
                      aria-hidden="true"
                      className="ml-0.5 text-destructive"
                    >
                      *
                    </span>
                  </FormLabel>
                  <Select
                    value={libraryField.value}
                    onValueChange={libraryField.onChange}
                    disabled={disabled || librariesLoading}
                  >
                    <FormControl>
                      <SelectTrigger onBlur={libraryField.onBlur} ref={libraryField.ref}>
                        <SelectValue placeholder="选择动作库" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {missingLibrary && libraryField.value ? (
                        <SelectItem value={libraryField.value} disabled>
                          已删除的动作库（请重新选择）
                        </SelectItem>
                      ) : null}
                      {libraries.length === 0 ? (
                        <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
                          暂无动作库
                        </div>
                      ) : null}
                      {libraries.map((library) => (
                        <SelectItem key={library.id} value={library.id}>
                          {library.name} · {library.actionCount} 条动作
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {missingLibrary ? (
                    <p className="text-[11px] text-status-live">
                      原动作库已不存在，请重新选择动作库。
                    </p>
                  ) : null}
                  {emptyLibrary ? (
                    <p className="text-[11px] text-status-warn">
                      该动作库暂无动作，触发时不会下发。
                    </p>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        );
      })}
    </div>
  );
}
