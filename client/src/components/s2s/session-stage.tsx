import { AudioLines, ExternalLink, Radio } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveAppUrl } from '@lark-apaas/client-toolkit/utils/resolveAppUrl';

import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';
import type { S2SSessionView } from '@client/src/features/s2s/types';

interface SessionStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  view: S2SSessionView;
  muted?: boolean;
}

export function SessionStage({
  videoRef,
  view,
  muted = false,
}: SessionStageProps) {
  const [needsPlay, setNeedsPlay] = useState(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';
  const stageLabel =
    view.phase === 'starting'
      ? '正在接通实时链路'
      : isLive
        ? '数字人画面接入中'
        : view.phase === 'error'
          ? '本次会话启动失败'
          : '';
  const hasVideoSize =
    view.metrics.videoWidth > 0 && view.metrics.videoHeight > 0;
  const stageRatio = hasVideoSize
    ? `${view.metrics.videoWidth} / ${view.metrics.videoHeight}`
    : '9 / 16';

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted, videoRef]);

  useEffect(() => {
    if (!view.videoReady) {
      setNeedsPlay(false);
      return;
    }
    videoRef.current?.play().catch(() => setNeedsPlay(true));
  }, [view.videoReady, videoRef]);

  useEffect(() => {
    const element = cameraVideoRef.current;
    if (!element) {
      return;
    }
    element.srcObject = view.cameraStream;
    if (view.cameraStream) {
      element.play().catch(() => undefined);
    }
    return () => {
      element.srcObject = null;
    };
  }, [view.cameraStream]);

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
        muted={muted}
        playsInline
        aria-label="数字人画面"
      />

      {!view.videoReady ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="relative flex h-20 w-20 items-center justify-center">
            <span className="absolute inset-0 rounded-full border border-primary/25" />
            <span className="absolute inset-3 rounded-full border border-primary/35" />
            {isBusy || isLive ? (
              <Radio className="h-7 w-7 animate-pulse text-primary" aria-hidden="true" />
            ) : (
              <AudioLines className="h-7 w-7 text-primary" aria-hidden="true" />
            )}
          </div>
          {stageLabel || (view.phase === 'error' && view.error) ? (
            <div>
              {stageLabel ? (
                <div className="text-[15px] font-medium">{stageLabel}</div>
              ) : null}
              {view.phase === 'error' && view.error ? (
                <p className="mt-1 max-w-[420px] text-[12px] leading-relaxed text-muted-foreground">
                  {view.error}
                </p>
              ) : null}
            </div>
          ) : null}
          {view.phase === 'error' ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to="/settings">检查配置</Link>
              </Button>
              {view.error.includes('麦克风') ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    window.open(resolveAppUrl('/'), '_blank', 'noopener')
                  }
                >
                  <ExternalLink className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  在新窗口打开
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {view.cameraStream ? (
        <div className="absolute right-3 top-3 z-10 aspect-video w-28 overflow-hidden rounded-md border border-border bg-background/85 shadow-lg sm:w-40">
          <video
            ref={cameraVideoRef}
            autoPlay
            muted
            playsInline
            aria-label="摄像头预览"
            className="h-full w-full object-cover [transform:scaleX(-1)]"
          />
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
          点击播放数字人声音
        </button>
      ) : null}
    </section>
  );
}
