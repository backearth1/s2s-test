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
  S2S_REFERENCE_KINDS,
  S2S_REFERENCE_KIND_LABELS,
  type S2SReferenceAsset,
  type S2SReferenceKind,
} from '@shared/api.interface';

const KIND_PLACEHOLDERS: Record<S2SReferenceKind, string> = {
  garment: '例如：当用户说“换件衣服”或“看看这件外套”时',
  object: '例如：当用户说“展示一下手里的物品”时',
  background: '例如：当用户说“换个背景”或“去海边看看”时',
};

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

  const handleAdd = (kind: S2SReferenceKind): void => {
    append({
      localId: createReferenceRuleLocalId(),
      triggerCondition: '',
      kind,
      referenceImageIds: [],
    });
  };

  return (
    <div className="space-y-3 rounded-md border border-border/70 bg-muted/20 p-3.5">
      <div>
        <div className="flex items-center gap-1.5 text-[12px] font-medium">
          <ImagePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          参考图触发
        </div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
          按「衣服 / 手持物品 / 背景」分类配置触发条件。衣服和背景可多选参考图，
          手持物品仅支持单选；命中触发条件后，会从该规则已选图片中随机下发一张。
        </p>
      </div>

      {referenceAssetsLoading ? (
        <p className="text-[11px] text-muted-foreground">正在读取参考图图集…</p>
      ) : null}
      {referenceAssetsError ? (
        <p className="text-[11px] text-status-live">
          参考图图集读取失败，请稍后重试或先到「动作库测试」检查。
        </p>
      ) : null}

      {S2S_REFERENCE_KINDS.map((kind) => {
        const kindLabel = S2S_REFERENCE_KIND_LABELS[kind];
        const isMultiSelect = kind !== 'object';
        const kindAssets = referenceAssets.filter(
          (asset) => asset.kind === kind,
        );
        const kindFields = fields
          .map((field, index) => ({ field, index }))
          .filter(({ index }) => (rules[index]?.kind ?? 'object') === kind);

        return (
          <section
            key={kind}
            className="space-y-2.5 rounded-md border border-border/70 bg-background/40 p-3"
            aria-label={`${kindLabel}参考图触发`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-medium">{kindLabel}</div>
                <p className="text-[11px] text-muted-foreground">
                  {kindAssets.length} 张参考图 · {kindFields.length} 条触发规则
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleAdd(kind)}
                disabled={
                  disabled ||
                  referenceAssetsLoading ||
                  kindAssets.length === 0
                }
                aria-label={`添加${kindLabel}参考图规则`}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                添加规则
              </Button>
            </div>

            {!referenceAssetsLoading &&
            !referenceAssetsError &&
            kindAssets.length === 0 ? (
              <p className="rounded-md border border-dashed border-border/70 px-3 py-2.5 text-[11px] text-muted-foreground">
                该分类暂无参考图，请先到「动作库测试」的参考图弹窗上传
                {kindLabel}参考图。
              </p>
            ) : kindFields.length === 0 ? (
              <p className="rounded-md border border-dashed border-border/70 px-3 py-3 text-center text-[11px] text-muted-foreground">
                还没有{kindLabel}触发规则
              </p>
            ) : null}

            {kindFields.map(({ field, index }, kindIndex) => {
              const value = rules[index];
              const selectedIds = Array.isArray(value?.referenceImageIds)
                ? value.referenceImageIds
                : [];
              const selectedAssets = selectedIds
                .map((id) => kindAssets.find((asset) => asset.id === id))
                .filter((asset): asset is S2SReferenceAsset => Boolean(asset));
              const missingCount = selectedIds.length - selectedAssets.length;
              const selectedText =
                selectedAssets.length === 1
                  ? selectedAssets[0].fileName
                  : `${selectedAssets.length} 张：${selectedAssets
                      .map((asset) => asset.fileName)
                      .join('、')}`;

              return (
                <div
                  key={field.id}
                  className="space-y-3 rounded-md border border-border/70 bg-background/50 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      {kindLabel}规则 {kindIndex + 1}
                      {selectedIds.length > 0
                        ? ` · 已选 ${selectedIds.length} 张`
                        : ''}
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      aria-label={`删除${kindLabel}参考图规则 ${kindIndex + 1}`}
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
                            placeholder={KIND_PLACEHOLDERS[kind]}
                            className="min-h-[64px] resize-y"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`referenceImageRules.${index}.referenceImageIds`}
                    render={({ field: imageField }) => {
                      const currentIds = Array.isArray(imageField.value)
                        ? imageField.value
                        : [];

                      const handleSelect = (assetId: string): void => {
                        if (!isMultiSelect) {
                          imageField.onChange([assetId]);
                          return;
                        }
                        const next = currentIds.includes(assetId)
                          ? currentIds.filter((id) => id !== assetId)
                          : [...currentIds, assetId];
                        imageField.onChange(next);
                      };

                      return (
                        <FormItem>
                          <FormLabel>
                            参考图（{kindLabel}）
                            <span
                              aria-hidden="true"
                              className="ml-0.5 text-destructive"
                            >
                              *
                            </span>
                          </FormLabel>
                          <p className="text-[11px] text-muted-foreground">
                            {isMultiSelect
                              ? '可多选，触发后从已选参考图中随机下发一张。'
                              : '仅支持单选一张。'}
                          </p>
                          {missingCount > 0 ? (
                            <p className="text-[11px] text-status-live">
                              有 {missingCount} 张原参考图已不存在或不属于
                              {kindLabel}分类，请重新选择。
                            </p>
                          ) : null}
                          {kindAssets.length > 0 ? (
                            <div className="grid max-h-[240px] grid-cols-3 gap-2 overflow-y-auto rounded-md border border-border/70 bg-muted/20 p-2 sm:grid-cols-4">
                              {kindAssets.map((asset) => {
                                const selected = currentIds.includes(asset.id);
                                return (
                                  <button
                                    key={asset.id}
                                    type="button"
                                    onClick={() => handleSelect(asset.id)}
                                    disabled={disabled}
                                    aria-pressed={selected}
                                    aria-label={`${
                                      selected && isMultiSelect
                                        ? '取消选择'
                                        : '选择'
                                    }${kindLabel}参考图 ${asset.fileName}`}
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
                          {selectedAssets.length > 0 ? (
                            <p className="text-[11px] text-muted-foreground">
                              已选：{selectedText}
                              {selectedAssets.length === 1 &&
                              selectedAssets[0].userText
                                ? ` · 跟随指令：${selectedAssets[0].userText}`
                                : ''}
                            </p>
                          ) : null}
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
