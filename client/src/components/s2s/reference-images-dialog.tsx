import {
  Check,
  Hand,
  ImagePlus,
  Loader2,
  RefreshCw,
  Shirt,
  Trash2,
  Wallpaper,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Image } from '@client/src/components/ui/image';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import {
  S2S_REFERENCE_DEFAULT_USER_TEXT,
  S2S_REFERENCE_KIND_LABELS,
} from '@client/src/features/s2s/reference-images';
import type {
  S2SReferenceImage,
  S2SReferenceKind,
} from '@client/src/features/s2s/types';
import { cn } from '@client/src/lib/utils';
import type { S2SReferenceAsset } from '@shared/api.interface';

const MAX_REFERENCE_BYTES = 16 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const SLOTS: ReadonlyArray<{
  kind: S2SReferenceKind;
  icon: typeof Shirt;
}> = [
  { kind: 'garment', icon: Shirt },
  { kind: 'object', icon: Hand },
  { kind: 'background', icon: Wallpaper },
];

interface ReferenceImagesDialogProps {
  open: boolean;
  value: S2SReferenceImage[];
  onOpenChange: (open: boolean) => void;
  onSave: (images: S2SReferenceImage[]) => void;
  galleryItems?: S2SReferenceAsset[];
  galleryLoading?: boolean;
  galleryError?: boolean;
  onRefreshGallery?: () => void;
  onUploadToGallery?: (
    kind: S2SReferenceKind,
    file: File,
  ) => Promise<S2SReferenceAsset>;
  onDeleteGalleryAsset?: (id: string) => Promise<void>;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('图片读取失败'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('图片读取失败'));
    reader.readAsDataURL(blob);
  });
}

export function ReferenceImagesDialog({
  open,
  value,
  onOpenChange,
  onSave,
  galleryItems = [],
  galleryLoading = false,
  galleryError = false,
  onRefreshGallery,
  onUploadToGallery,
  onDeleteGalleryAsset,
}: ReferenceImagesDialogProps) {
  const [draft, setDraft] = useState<
    Partial<Record<S2SReferenceKind, S2SReferenceImage>>
  >({});
  const [reading, setReading] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingKindRef = useRef<S2SReferenceKind | null>(null);
  const hasGallery = Boolean(onUploadToGallery);

  useEffect(() => {
    if (!open) {
      return;
    }
    const next: Partial<Record<S2SReferenceKind, S2SReferenceImage>> = {};
    for (const item of value) {
      next[item.kind] = {
        ...item,
        userText: item.userText ?? S2S_REFERENCE_DEFAULT_USER_TEXT[item.kind],
      };
    }
    setDraft(next);
    setReading(false);
    setDeletingId('');
  }, [open, value]);

  const images = useMemo(
    () =>
      SLOTS.map((slot) => draft[slot.kind]).filter(
        (item): item is S2SReferenceImage => Boolean(item),
      ),
    [draft],
  );

  const choose = (kind: S2SReferenceKind): void => {
    if (reading) {
      return;
    }
    pendingKindRef.current = kind;
    const input = inputRef.current;
    if (!input) {
      return;
    }
    input.value = '';
    input.click();
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    const kind = pendingKindRef.current;
    event.target.value = '';
    pendingKindRef.current = null;
    if (!file || !kind) {
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error('仅支持 PNG / JPG / WebP');
      return;
    }
    const existing = draft[kind];
    const total =
      images.reduce((sum, item) => sum + item.sizeBytes, 0) -
      (existing?.sizeBytes ?? 0) +
      file.size;
    if (total > MAX_REFERENCE_BYTES) {
      toast.error('参考图总大小不能超过 16MB');
      return;
    }
    setReading(true);
    try {
      const imageUri = await readBlobAsDataUrl(file);
      let asset: S2SReferenceAsset | null = null;
      if (onUploadToGallery) {
        asset = await onUploadToGallery(kind, file);
      }
      setDraft((prev) => ({
        ...prev,
        [kind]: {
          kind,
          imageId: asset
            ? asset.id
            : `${kind}-${Date.now().toString(36)}-${Math.random()
                .toString(36)
                .slice(2, 6)}`,
          imageUri,
          fileName: asset?.fileName ?? file.name,
          sizeBytes: asset?.sizeBytes ?? file.size,
          userText: asset?.userText || S2S_REFERENCE_DEFAULT_USER_TEXT[kind],
        },
      }));
      if (asset) {
        toast.success('已加入参考图图集');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '图片读取失败');
    } finally {
      setReading(false);
    }
  };

  const selectGalleryAsset = async (
    asset: S2SReferenceAsset,
  ): Promise<void> => {
    if (reading || deletingId) {
      return;
    }
    const existing = draft[asset.kind];
    const total =
      images.reduce((sum, item) => sum + item.sizeBytes, 0) -
      (existing?.sizeBytes ?? 0) +
      asset.sizeBytes;
    if (total > MAX_REFERENCE_BYTES) {
      toast.error('参考图总大小不能超过 16MB');
      return;
    }
    setReading(true);
    try {
      const { dataUri: imageUri } = await s2sApi.getReferenceAssetData(
        asset.id,
      );
      if (!imageUri) {
        throw new Error('参考图读取失败');
      }
      setDraft((prev) => ({
        ...prev,
        [asset.kind]: {
          kind: asset.kind,
          imageId: asset.id,
          imageUri,
          fileName: asset.fileName,
          sizeBytes: asset.sizeBytes,
          userText:
            asset.userText || S2S_REFERENCE_DEFAULT_USER_TEXT[asset.kind],
        },
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '参考图读取失败');
    } finally {
      setReading(false);
    }
  };

  const handleDeleteGalleryAsset = async (
    asset: S2SReferenceAsset,
  ): Promise<void> => {
    if (!onDeleteGalleryAsset || deletingId || reading) {
      return;
    }
    setDeletingId(asset.id);
    try {
      await onDeleteGalleryAsset(asset.id);
    } catch {
      // Parent reports the failure toast.
    } finally {
      setDeletingId('');
    }
  };

  const remove = (kind: S2SReferenceKind): void => {
    setDraft((prev) => {
      const next = { ...prev };
      delete next[kind];
      return next;
    });
  };

  const updateUserText = (kind: S2SReferenceKind, userText: string): void => {
    setDraft((prev) => {
      const item = prev[kind];
      if (!item) {
        return prev;
      }
      return { ...prev, [kind]: { ...item, userText } };
    });
  };

  const handleSave = (): void => {
    if (reading || deletingId) {
      return;
    }
    onSave(images);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!reading) {
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>选择参考图</DialogTitle>
          <DialogDescription className="text-[12px] leading-relaxed text-muted-foreground">
            {hasGallery
              ? '从图集选择或上传本地图片，填写跟随指令。保存后回到页面，开始会话并在控制栏点击「下发参考图」应用到数字人。'
              : '选择图片并填写跟随指令。保存后回到页面，开始会话并在控制栏点击「下发参考图」应用到数字人。'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          {SLOTS.map((slot) => {
            const label = S2S_REFERENCE_KIND_LABELS[slot.kind];
            const item = draft[slot.kind];
            const Icon = slot.icon;
            return (
              <div key={slot.kind} className="flex min-w-0 flex-col gap-2">
                <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </div>
                <div className="relative aspect-square overflow-hidden rounded-md border border-border bg-muted/30">
                  {item ? (
                    <>
                      <button
                        type="button"
                        onClick={() => choose(slot.kind)}
                        disabled={reading}
                        className="block h-full w-full"
                        aria-label={
                          hasGallery
                            ? `上传新${label}参考图并加入图集`
                            : `更换${label}参考图`
                        }
                      >
                        <Image
                          src={item.imageUri}
                          alt={`${label}参考图`}
                          width={160}
                          height={160}
                          loading="eager"
                          className="h-full w-full object-cover"
                        />
                      </button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        onClick={() => remove(slot.kind)}
                        disabled={reading}
                        className="absolute right-1 top-1 h-6 w-6 rounded-full"
                        aria-label={`移除${label}参考图`}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => choose(slot.kind)}
                      disabled={reading}
                      className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
                      aria-label={
                        hasGallery
                          ? `上传${label}参考图并加入图集`
                          : `选择${label}参考图`
                      }
                    >
                      <ImagePlus className="h-5 w-5" aria-hidden="true" />
                      <span className="text-[11px]">
                        {hasGallery ? '上传' : '选择'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {hasGallery ? (
          <div className="space-y-2 border-t border-border/70 pt-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[12px] font-medium">参考图图集</div>
              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <span>点击图片快速切换</span>
                {onRefreshGallery ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={onRefreshGallery}
                    disabled={galleryLoading}
                    aria-label="刷新参考图图集"
                  >
                    <RefreshCw
                      className={cn(
                        'h-3.5 w-3.5',
                        galleryLoading && 'animate-spin',
                      )}
                      aria-hidden="true"
                    />
                  </Button>
                ) : null}
              </div>
            </div>
            {galleryLoading ? (
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="space-y-1.5">
                    <Skeleton className="aspect-square w-full rounded-md" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                ))}
              </div>
            ) : galleryError ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-3 py-2 text-[11px] text-status-warn">
                <span>图集读取失败</span>
                {onRefreshGallery ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRefreshGallery}
                  >
                    重试
                  </Button>
                ) : null}
              </div>
            ) : galleryItems.length === 0 ? (
              <div className="rounded-md border border-dashed border-border px-3 py-3 text-center text-[11px] text-muted-foreground">
                图集为空，上传本地图片会自动加入图集
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {galleryItems.map((asset) => {
                  const selected = draft[asset.kind]?.imageId === asset.id;
                  const label = S2S_REFERENCE_KIND_LABELS[asset.kind];
                  const deleting = deletingId === asset.id;
                  return (
                    <div key={asset.id} className="min-w-0 space-y-1">
                      <div
                        className={cn(
                          'relative aspect-square overflow-hidden rounded-md border bg-muted/30',
                          selected
                            ? 'border-primary ring-1 ring-primary'
                            : 'border-border',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => void selectGalleryAsset(asset)}
                          disabled={reading || Boolean(deletingId)}
                          className="block h-full w-full"
                          aria-label={`选择图集${label}参考图 ${asset.fileName}`}
                          aria-pressed={selected}
                        >
                          {asset.previewUrl ? (
                            <Image
                              src={asset.previewUrl}
                              alt={`图集 ${asset.fileName}`}
                              width={160}
                              height={160}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
                              无预览
                            </span>
                          )}
                        </button>
                        <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-background/85 px-1 py-0.5 text-[10px] text-foreground">
                          {label}
                        </span>
                        {onDeleteGalleryAsset ? (
                          <Button
                            type="button"
                            variant="secondary"
                            size="icon"
                            onClick={() =>
                              void handleDeleteGalleryAsset(asset)
                            }
                            disabled={reading || deleting}
                            className="absolute right-1 top-1 h-6 w-6 rounded-full"
                            aria-label={`删除图集图片 ${asset.fileName}`}
                          >
                            {deleting ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            )}
                          </Button>
                        ) : null}
                      </div>
                      <div
                        className="truncate text-[10px] text-muted-foreground"
                        title={asset.fileName}
                      >
                        {asset.fileName}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="text-[11px] text-muted-foreground">
              本地上传的图片会自动加入图集，之后可直接点击切换。
            </div>
          </div>
        ) : null}

        {images.length > 0 ? (
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-[12px] font-medium">跟随指令</div>
              <div className="text-[11px] text-muted-foreground">
                随参考图一起下发，可修改
              </div>
            </div>
            <div className="space-y-2.5">
              {SLOTS.map((slot) => {
                const item = draft[slot.kind];
                if (!item) {
                  return null;
                }
                const label = S2S_REFERENCE_KIND_LABELS[slot.kind];
                return (
                  <label key={slot.kind} className="block space-y-1.5">
                    <span className="text-[12px] text-muted-foreground">
                      {label}指令
                    </span>
                    <Textarea
                      value={item.userText}
                      onChange={(event) =>
                        updateUserText(slot.kind, event.target.value)
                      }
                      disabled={reading}
                      rows={2}
                      placeholder={S2S_REFERENCE_DEFAULT_USER_TEXT[slot.kind]}
                      className="min-h-[52px] resize-none text-[12px] leading-relaxed"
                      aria-label={`${label}跟随指令`}
                    />
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}

        <DialogFooter>
          {images.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft({})}
              disabled={reading}
            >
              清空
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={handleSave}
            disabled={reading || Boolean(deletingId)}
          >
            <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
            保存参考图
          </Button>
        </DialogFooter>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => void handleFileChange(event)}
        />
      </DialogContent>
    </Dialog>
  );
}
