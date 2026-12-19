import { AudioLines, Radio } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';
import type { ActionTestView } from '@client/src/features/s2s/action-test-engine';

interface ActionTestStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  view: ActionTestView;
}

export function ActionTestStage({ videoRef, view }: ActionTestStageProps) {
  const [needsPlay, setNeedsPlay] = useState(false);
  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';
  const hasVideoSize = view.videoWidth > 0 && view.videoHeight > 0;
  const stageRatio = hasVideoSize
    ? `${view.videoWidth} / ${view.videoHeight}`
    : '9 / 16';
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

  useEffect(() => {
    if (!view.videoReady) {
      setNeedsPlay(false);
      return;
    }
    videoRef.current?.play().catch(() => setNeedsPlay(true));
  }, [videoRef, view.videoReady]);

  return (
    <section
      className="stage-frame relative flex h-full w-auto max-w-full items-center justify-center overflow-hidden border-b border-border lg:border-b-0 lg:border-r"
      style={{ aspectRatio: stageRatio }}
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
    </section>
  );
}
