import { ChevronDown, ChevronUp, ImageOff, RefreshCw } from 'lucide-react';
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
  selectedLabel?: string;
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
  selectedLabel,
}: AvatarPickerProps) {
  const [expanded, setExpanded] = useState(false);
  const selectedAvatar = avatars.find((avatar) => avatar.id === selectedId);
  const libraryId = 'avatar-library-grid';

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[12px] font-medium">{label}</div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">{hint}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={expanded}
            aria-controls={libraryId}
            onClick={() => setExpanded((value) => !value)}
            disabled={disabled}
          >
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {expanded ? '收起形象库' : '展开形象库'}
          </Button>
          <Button
            type="button"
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
      </div>

      {error && (expanded || !selectedAvatar) ? (
        <div className="rounded-md border border-status-live/40 bg-status-live/10 px-3 py-2 text-[11px] text-status-live">
          形象库读取失败，请先保存并验证 Vidu API Key。
        </div>
      ) : null}

      {!expanded ? (
        selectedAvatar ? (
          <div className="flex items-center gap-3 rounded-md border border-primary/40 bg-primary/5 p-2">
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
              <AvatarThumb avatar={selectedAvatar} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-[12px] font-medium">
                  {selectedAvatar.name}
                </span>
                <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-medium leading-none text-primary">
                  当前
                </span>
              </div>
              <div className="mt-1 truncate text-[10px] text-muted-foreground">
                {selectedAvatar.id}
              </div>
            </div>
          </div>
        ) : selectedId ? (
          <div className="flex items-center gap-3 rounded-md border border-border bg-muted/30 p-2">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border border-border bg-muted">
              <ImageOff
                className="h-5 w-5 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-medium">
                {selectedLabel || '已选形象'}
              </div>
              <div className="mt-1 truncate text-[10px] text-muted-foreground">
                当前形象不在形象库中
              </div>
            </div>
          </div>
        ) : error ? null : loading ? (
          <div className="rounded-md border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted-foreground">
            正在读取形象库…
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted-foreground">
            尚未选择形象，展开形象库选择。
          </div>
        )
      ) : (
        <div id={libraryId} className="space-y-2">
          {avatars.length === 0 && !loading ? (
            <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border px-3 py-6 text-center">
              <ImageOff
                className="h-5 w-5 text-muted-foreground"
                aria-hidden="true"
              />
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
                    onClick={() => {
                      onSelect(avatar);
                      setExpanded(false);
                    }}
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
      )}
    </div>
  );
}
