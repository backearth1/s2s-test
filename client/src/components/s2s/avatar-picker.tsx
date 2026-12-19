import { ImageOff, RefreshCw } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { cn } from '@client/src/lib/utils';
import type { S2SAvatar } from '@shared/api.interface';

interface AvatarPickerProps {
  avatars: S2SAvatar[];
  selectedId: string;
  loading: boolean;
  error: boolean;
  disabled: boolean;
  onSelect: (avatar: S2SAvatar) => void;
  onRefresh: () => void;
  label?: string;
  hint?: string;
}

export function AvatarThumb({ avatar }: { avatar: S2SAvatar }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative h-full w-full bg-muted">
      <div className="absolute inset-0 flex items-center justify-center text-[15px] font-medium text-muted-foreground">
        {avatar.name.slice(0, 1)}
      </div>
      {avatar.coverUrl && !failed ? (
        <Image
          src={avatar.coverUrl}
          alt={`形象 ${avatar.name}`}
          width={96}
          sizes="(min-width: 640px) 72px, 20vw"
          className="relative h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : null}
    </div>
  );
}

export function AvatarPicker({
  avatars,
  selectedId,
  loading,
  error,
  disabled,
  onSelect,
  onRefresh,
  label = '默认数字人形象',
  hint = '来自 Vidu 资产库，下一场会话生效。',
}: AvatarPickerProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[12px] font-medium">{label}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="刷新形象库"
          onClick={onRefresh}
          disabled={loading || disabled}
        >
          <RefreshCw
            className={cn('h-4 w-4', loading && 'animate-spin')}
            aria-hidden="true"
          />
        </Button>
      </div>

      {error ? (
        <div className="rounded-md border border-status-live/40 bg-status-live/10 px-3 py-2 text-[11px] text-status-live">
          形象库读取失败，请先保存并验证 Vidu API Key。
        </div>
      ) : null}

      {avatars.length === 0 && !loading ? (
        <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border px-3 py-6 text-center">
          <ImageOff className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          <div className="text-[12px] text-muted-foreground">
            还没有可用形象，去 Vidu 资产库创建一个。
          </div>
        </div>
      ) : null}

      <div className="max-h-[min(30vh,220px)] overflow-y-auto overscroll-contain pr-1">
        <div
          className="grid grid-cols-5 gap-1.5 sm:grid-cols-7"
          role="radiogroup"
          aria-label={label}
        >
          {avatars.map((avatar) => {
            const selected = avatar.id === selectedId;
            return (
              <button
                key={avatar.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onSelect(avatar)}
                disabled={disabled}
                title={`${avatar.name} · ${avatar.id}`}
                className={cn(
                  'group overflow-hidden rounded-md border text-left transition-colors duration-200',
                  selected
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-muted/30 hover:border-primary/50 hover:bg-accent/60',
                )}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-muted">
                  <AvatarThumb avatar={avatar} />
                  {selected ? (
                    <span className="absolute right-1 top-1 rounded-full bg-primary px-1 py-0.5 text-[8px] font-medium leading-none text-primary-foreground">
                      当前
                    </span>
                  ) : null}
                </div>
                <div className="px-1 py-0.5">
                  <div className="truncate text-[9px] leading-4">
                    {avatar.name}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
