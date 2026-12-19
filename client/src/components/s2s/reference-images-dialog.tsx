import {
  Check,
  Hand,
  ImagePlus,
  Loader2,
  Shirt,
  Wallpaper,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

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
import { Textarea } from '@client/src/components/ui/textarea';
import {
  S2S_REFERENCE_DEFAULT_USER_TEXT,
  S2S_REFERENCE_KIND_LABELS,
} from '@client/src/features/s2s/reference-images';
import type {
  S2SReferenceImage,
  S2SReferenceKind,
} from '@client/src/features/s2s/types';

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
  live?: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (images: S2SReferenceImage[]) => Promise<boolean>;
}

function readFileAsDataUrl(file: File): Promise<string> {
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
    reader.readAsDataURL(file);
  });
}

export function ReferenceImagesDialog({
  open,
  value,
  live = false,
  onOpenChange,
  onApply,
}: ReferenceImagesDialogProps) {
  const [draft, setDraft] = useState<
    Partial<Record<S2SReferenceKind, S2SReferenceImage>>
  >({});
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingKindRef = useRef<S2SReferenceKind | null>(null);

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
    setBusy(false);
    setReading(false);
  }, [open, value]);

  const images = useMemo(
    () =>
      SLOTS.map((slot) => draft[slot.kind]).filter(
        (item): item is S2SReferenceImage => Boolean(item),
      ),
    [draft],
  );

  const choose = (kind: S2SReferenceKind): void => {
    if (busy || reading) {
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
      const imageUri = await readFileAsDataUrl(file);
      setDraft((prev) => ({
        ...prev,
        [kind]: {
          kind,
          imageId: `${kind}-${Date.now().toString(36)}-${Math.random()
            .toString(36)
            .slice(2, 6)}`,
          imageUri,
          fileName: file.name,
          sizeBytes: file.size,
          userText: S2S_REFERENCE_DEFAULT_USER_TEXT[kind],
        },
      }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '图片读取失败');
    } finally {
      setReading(false);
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

  const handleApply = async (): Promise<void> => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      const ok = await onApply(images);
      if (ok) {
        onOpenChange(false);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) {
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>参考图</DialogTitle>
          <DialogDescription className="sr-only">
            衣服、手持物品和背景参考图及跟随指令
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
                        disabled={busy || reading}
                        className="block h-full w-full"
                        aria-label={`更换${label}参考图`}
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
                        disabled={busy || reading}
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
                      disabled={busy || reading}
                      className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
                      aria-label={`选择${label}参考图`}
                    >
                      <ImagePlus className="h-5 w-5" aria-hidden="true" />
                      <span className="text-[11px]">选择</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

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
                      disabled={busy || reading}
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
              disabled={busy || reading}
            >
              清空
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={() => void handleApply()}
            disabled={busy || reading}
          >
            {busy ? (
              <Loader2
                className="mr-1.5 h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            {live ? '下发参考图' : '保存参考图'}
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
