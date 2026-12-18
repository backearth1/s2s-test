import {
  AlertCircle,
  AudioLines,
  ImagePlus,
  Loader2,
  Pause,
  Play,
  PhoneOff,
  Radio,
  RefreshCw,
  ScrollText,
  User,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { cn } from '@client/src/lib/utils';
import type {
  ActionTestLogEntry,
  ActionTestView,
} from '@client/src/features/s2s/action-test-engine';
import type { S2SAvatar } from '@shared/api.interface';

const EMPTY_AVATAR = '__empty__';

interface ActionTestConsoleProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  view: ActionTestView;
  avatars: S2SAvatar[];
  selectedAvatarId: string;
  avatarsLoading: boolean;
  avatarsError: boolean;
  configReady: boolean;
  intervalInput: string;
  libraryName: string;
  actionCount: number;
  referenceCount: number;
  referenceSummary: string;
  onSelectAvatar: (avatarId: string) => void;
  onRefreshAvatars: () => void;
  onIntervalChange: (value: string) => void;
  onIntervalBlur: () => void;
  onStart: () => void;
  onStop: () => void;
  onToggleAuto: () => void;
  onManualDispatch: () => void;
  onOpenReferences: () => void;
}

function formatLogTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString('zh-CN', { hour12: false });
}

function triggerLabel(entry: ActionTestLogEntry): string {
  if (entry.trigger === 'initial') {
    return '首次';
  }
  if (entry.trigger === 'manual') {
    return '手动';
  }
  return '自动';
}

export function ActionTestConsole({
  videoRef,
  view,
  avatars,
  selectedAvatarId,
  avatarsLoading,
  avatarsError,
  configReady,
  intervalInput,
  libraryName,
  actionCount,
  referenceCount,
  referenceSummary,
  onSelectAvatar,
  onRefreshAvatars,
  onIntervalChange,
  onIntervalBlur,
  onStart,
  onStop,
  onToggleAuto,
  onManualDispatch,
  onOpenReferences,
}: ActionTestConsoleProps) {
  const [needsPlay, setNeedsPlay] = useState(false);
  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';
  const hasVideoSize = view.videoWidth > 0 && view.videoHeight > 0;
  const ratio = hasVideoSize ? view.videoWidth / view.videoHeight : 16 / 9;
  const stageStyle = {
    aspectRatio: hasVideoSize
      ? `${view.videoWidth} / ${view.videoHeight}`
      : '16 / 9',
    width: '100%',
    maxWidth: `min(100%, calc(min(calc(100dvh - 300px), 720px) * ${ratio}))`,
    maxHeight: 'min(calc(100dvh - 300px), 720px)',
    minHeight: view.videoReady ? undefined : '320px',
    marginInline: 'auto',
  };
  const stageLabel =
    view.phase === 'starting'
      ? '正在接通 Avatar Live'
      : isLive
        ? '数字人画面接入中'
        : view.phase === 'error'
          ? 'Avatar Live 启动失败'
          : view.phase === 'ended' && view.error
            ? view.error
            : '';
  const startDisabled =
    isBusy || !configReady || !selectedAvatarId || avatarsLoading;

  useEffect(() => {
    if (!view.videoReady) {
      setNeedsPlay(false);
      return;
    }
    videoRef.current?.play().catch(() => setNeedsPlay(true));
  }, [videoRef, view.videoReady]);

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <div
        className="stage-frame relative flex items-center justify-center overflow-hidden rounded-lg border border-border"
        style={stageStyle}
      >
        <video
          ref={videoRef}
          className={cn(
            'h-full w-full object-contain transition-opacity duration-300',
            view.videoReady ? 'opacity-100' : 'opacity-0',
          )}
          autoPlay
          playsInline
          aria-label="Avatar Live 画面"
        />

        {!view.videoReady ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
            <div className="relative flex h-20 w-20 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-primary/25" />
              <span className="absolute inset-3 rounded-full border border-primary/35" />
              {isBusy || isLive ? (
                <Radio
                  className="h-7 w-7 animate-pulse text-primary"
                  aria-hidden="true"
                />
              ) : (
                <AudioLines className="h-7 w-7 text-primary" aria-hidden="true" />
              )}
            </div>
            {stageLabel ? (
              <div className="max-w-[460px] text-[13px] leading-relaxed text-muted-foreground">
                {stageLabel}
              </div>
            ) : null}
            {view.phase === 'error' ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link to="/settings">检查配置</Link>
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {needsPlay ? (
          <button
            type="button"
            onClick={() => {
              videoRef.current?.play().catch(() => undefined);
              setNeedsPlay(false);
            }}
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/45 text-[13px] text-foreground backdrop-blur-sm"
          >
            点击播放数字人画面
          </button>
        ) : null}
      </div>

      <div className="panel flex flex-col gap-2 rounded-lg px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <User className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="shrink-0 text-[11px] text-muted-foreground">形象</span>
            <Select
              value={selectedAvatarId || EMPTY_AVATAR}
              onValueChange={(next) => {
                if (next !== EMPTY_AVATAR) {
                  onSelectAvatar(next);
                }
              }}
              disabled={isLive || isBusy || avatarsLoading}
            >
              <SelectTrigger
                className="h-9 w-[210px] bg-muted/40"
                aria-label="选择形象 ID"
                title={selectedAvatarId || '选择形象'}
              >
                <SelectValue
                  placeholder={avatarsLoading ? '读取形象库…' : '选择形象'}
                />
              </SelectTrigger>
              <SelectContent>
                {selectedAvatarId ? null : (
                  <SelectItem value={EMPTY_AVATAR} disabled>
                    选择形象
                  </SelectItem>
                )}
                {avatars.map((avatar) => (
                  <SelectItem key={avatar.id} value={avatar.id}>
                    {avatar.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              aria-label="刷新形象库"
              onClick={onRefreshAvatars}
              disabled={avatarsLoading || isLive || isBusy}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', avatarsLoading && 'animate-spin')}
                aria-hidden="true"
              />
            </Button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="shrink-0 text-[11px] text-muted-foreground">间隔</span>
            <Input
              type="number"
              min={1}
              max={120}
              step={1}
              value={intervalInput}
              onChange={(event) => onIntervalChange(event.target.value)}
              onBlur={onIntervalBlur}
              className="tnum h-9 w-20 bg-muted/40"
              aria-label="自动下发间隔秒数"
              disabled={isBusy}
            />
            <span className="shrink-0 text-[11px] text-muted-foreground">秒</span>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {isLive ? (
              <Button variant="destructive" onClick={onStop}>
                <PhoneOff className="mr-1.5 h-4 w-4" aria-hidden="true" />
                挂断
              </Button>
            ) : (
              <Button onClick={onStart} disabled={startDisabled}>
                {view.phase === 'starting' || view.phase === 'ending' ? (
                  <Loader2
                    className="mr-1.5 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Play className="mr-1.5 h-4 w-4" aria-hidden="true" />
                )}
                {view.phase === 'starting'
                  ? '连接中'
                  : view.phase === 'ending'
                    ? '挂断中'
                    : '开启 Avatar Live'}
              </Button>
            )}
          </div>
        </div>

        {selectedAvatarId ? (
          <div className="truncate font-mono text-[10px] text-muted-foreground">
            ID {selectedAvatarId}
          </div>
        ) : null}

        {avatarsError ? (
          <div className="flex items-center gap-1.5 text-[11px] text-status-warn">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            形象库读取失败，可在全局配置检查 Vidu API Key。
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenReferences}
            disabled={isBusy || view.referenceBusy}
            title={isLive ? '直播中下发参考图' : '选择参考图，开启后自动生效'}
          >
            <ImagePlus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            参考图
            {referenceCount > 0 ? (
              <span className="tnum ml-1 text-muted-foreground">
                {referenceCount}
              </span>
            ) : null}
          </Button>
          <Button
            variant={view.autoDispatch ? 'secondary' : 'outline'}
            size="sm"
            onClick={onToggleAuto}
            disabled={!isLive}
            aria-pressed={view.autoDispatch}
          >
            {view.autoDispatch ? (
              <Pause className="mr-1.5 h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            {view.autoDispatch ? '暂停自动' : '继续自动'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onManualDispatch}
            disabled={!isLive || actionCount === 0 || view.referenceBusy}
          >
            <Zap className="mr-1.5 h-4 w-4" aria-hidden="true" />
            下发下一条
          </Button>
          <div className="min-w-0 flex-1 text-[11px] text-muted-foreground">
            {isLive ? (
              view.currentActionContent ? (
                <span className="block truncate">
                  当前：{view.currentActionContent}
                </span>
              ) : (
                <span>等待动作</span>
              )
            ) : (
              <span className="block truncate">
                {libraryName
                  ? `动作库：${libraryName} · ${actionCount} 条`
                  : '未选择动作库'}
              </span>
            )}
          </div>
          {view.dispatchedCount > 0 ? (
            <span className="tnum shrink-0 text-[10px] text-muted-foreground">
              已下发 {view.dispatchedCount} 次
            </span>
          ) : null}
        </div>

        {view.referenceBusy ? (
          <div className="flex items-center gap-1.5 text-[11px] text-status-warn">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            参考图下发处理中，动作将在完成后继续
          </div>
        ) : referenceCount > 0 ? (
          <div className="truncate text-[11px] text-muted-foreground">
            当前参考图：{referenceSummary}
          </div>
        ) : null}

        {view.notice ? (
          <div className="flex items-start gap-1.5 text-[11px] leading-relaxed text-status-warn">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{view.notice}</span>
          </div>
        ) : null}
      </div>

      <div className="panel flex h-[220px] min-w-0 flex-col overflow-hidden rounded-lg">
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2.5">
          <div className="flex items-center gap-2 text-[12px] font-medium">
            <ScrollText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            下发记录
          </div>
          <span className="tnum text-[10px] text-muted-foreground">
            {view.log.length} 条
          </span>
        </div>
        {view.log.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-4 text-center text-[12px] text-muted-foreground">
            还没有下发记录
          </div>
        ) : (
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2">
            {view.log.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start gap-2 rounded-md border border-border/60 bg-muted/20 px-2 py-1.5"
              >
                <span className="tnum mt-0.5 shrink-0 font-mono text-[10px] text-muted-foreground">
                  {formatLogTime(entry.at)}
                </span>
                <Badge
                  variant={
                    entry.kind === 'action' && entry.trigger === 'manual'
                      ? 'secondary'
                      : 'outline'
                  }
                  className={cn(
                    'mt-0.5 shrink-0 text-[9px]',
                    entry.kind === 'reference' && 'border-primary/40 text-primary',
                  )}
                >
                  {entry.kind === 'reference' ? '图片' : triggerLabel(entry)}
                </Badge>
                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-[11px] leading-relaxed">
                  {entry.content}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
