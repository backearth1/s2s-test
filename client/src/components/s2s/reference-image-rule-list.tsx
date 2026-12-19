import { Check, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, type UseFormReturn } from 'react-hook-form';

import { Button } from '@client/src/components/ui/button';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Image } from '@client/src/components/ui/image';
import { Textarea } from '@client/src/components/ui/textarea';
import {
  createReferenceRuleLocalId,
  type PersonaFormValues,
} from '@client/src/features/s2s/persona-schema';
import { cn } from '@client/src/lib/utils';
import {
  S2S_REFERENCE_KIND_LABELS,
  type S2SReferenceAsset,
} from '@shared/api.interface';

interface ReferenceImageRuleListProps {
  form: UseFormReturn<PersonaFormValues>;
  referenceAssets: S2SReferenceAsset[];
  referenceAssetsLoading: boolean;
  referenceAssetsError: boolean;
  disabled: boolean;
}

export function ReferenceImageRuleList({
  form,
  referenceAssets,
  referenceAssetsLoading,
  referenceAssetsError,
  disabled,
}: ReferenceImageRuleListProps) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'referenceImageRules',
  });
  const rules = form.watch('referenceImageRules');

  const handleAdd = (): void => {
    append({
      localId: createReferenceRuleLocalId(),
      triggerCondition: '',
      referenceImageId: '',
    });
  };

  return (
    <div className="space-y-3 rounded-md border border-border/70 bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[12px] font-medium">
            <ImagePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            参考图触发
          </div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
            可配置多组「触发条件 + 参考图」。用户问题命中任意一条时，Qwen 会调用
            trigger_reference_image，将数字人切换为对应参考图。
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          disabled={
            disabled ||
            referenceAssetsLoading ||
            referenceAssets.length === 0
          }
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          添加参考图规则
        </Button>
      </div>

      {referenceAssetsLoading ? (
        <p className="text-[11px] text-muted-foreground">正在读取参考图图集…</p>
      ) : null}
      {referenceAssetsError ? (
        <p className="text-[11px] text-status-live">
          参考图图集读取失败，请稍后重试或先到「动作库测试」检查。
        </p>
      ) : null}
      {!referenceAssetsLoading &&
      !referenceAssetsError &&
      referenceAssets.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/70 px-3 py-2.5 text-[11px] text-muted-foreground">
          还没有参考图，请先到「动作库测试」的参考图弹窗上传图片，上传后会自动加入参考图图集。
        </p>
      ) : null}

      {fields.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/70 px-3 py-4 text-center text-[11px] text-muted-foreground">
          还没有参考图触发规则，点击右上角「添加参考图规则」新增。
        </p>
      ) : null}

      {fields.map((field, index) => {
        const value = rules[index];
        const selectedAsset = referenceAssets.find(
          (asset) => asset.id === value?.referenceImageId,
        );
        const missingAsset = Boolean(
          value?.referenceImageId &&
            !selectedAsset &&
            !referenceAssetsLoading,
        );

        return (
          <div
            key={field.id}
            className="space-y-3 rounded-md border border-border/70 bg-background/50 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-medium text-muted-foreground">
                参考图规则 {index + 1}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label={`删除参考图规则 ${index + 1}`}
                onClick={() => remove(index)}
                disabled={disabled}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>

            <FormField
              control={form.control}
              name={`referenceImageRules.${index}.triggerCondition`}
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
                      placeholder="例如：当用户说“换件衣服”或“看看这件外套”时"
                      className="min-h-[64px] resize-y"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name={`referenceImageRules.${index}.referenceImageId`}
              render={({ field: imageField }) => (
                <FormItem>
                  <FormLabel>
                    参考图
                    <span
                      aria-hidden="true"
                      className="ml-0.5 text-destructive"
                    >
                      *
                    </span>
                  </FormLabel>
                  {missingAsset ? (
                    <p className="text-[11px] text-status-live">
                      原参考图已不存在，请重新选择参考图。
                    </p>
                  ) : null}
                  {referenceAssets.length > 0 ? (
                    <div className="grid max-h-[240px] grid-cols-3 gap-2 overflow-y-auto rounded-md border border-border/70 bg-muted/20 p-2 sm:grid-cols-4">
                      {referenceAssets.map((asset) => {
                        const selected = imageField.value === asset.id;
                        const kindLabel =
                          S2S_REFERENCE_KIND_LABELS[asset.kind];
                        return (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => imageField.onChange(asset.id)}
                            disabled={disabled}
                            aria-pressed={selected}
                            aria-label={`选择${kindLabel}参考图 ${asset.fileName}`}
                            className={cn(
                              'min-w-0 overflow-hidden rounded-md border bg-background text-left transition-colors',
                              selected
                                ? 'border-primary ring-1 ring-primary'
                                : 'border-border hover:border-primary/50',
                            )}
                          >
                            <div className="relative aspect-square bg-muted/30">
                              {asset.previewUrl ? (
                                <Image
                                  src={asset.previewUrl}
                                  alt={`${kindLabel}参考图 ${asset.fileName}`}
                                  width={120}
                                  height={120}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <span className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
                                  无预览
                                </span>
                              )}
                              <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-background/85 px-1 py-0.5 text-[10px] text-foreground">
                                {kindLabel}
                              </span>
                              {selected ? (
                                <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                  <Check
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </span>
                              ) : null}
                            </div>
                            <div
                              className="truncate px-1.5 py-1 text-[10px] text-muted-foreground"
                              title={asset.fileName}
                            >
                              {asset.fileName}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                  {selectedAsset ? (
                    <p className="text-[11px] text-muted-foreground">
                      已选：{S2S_REFERENCE_KIND_LABELS[selectedAsset.kind]} ·{' '}
                      {selectedAsset.fileName}
                      {selectedAsset.userText
                        ? ` · 跟随指令：${selectedAsset.userText}`
                        : ''}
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
