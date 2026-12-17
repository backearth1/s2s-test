import {
  AudioLines,
  Camera,
  CameraOff,
  ExternalLink,
  Hand,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { resolveAppUrl } from '@lark-apaas/client-toolkit/utils/resolveAppUrl';

import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { cn } from '@client/src/lib/utils';
import type { S2SSessionView } from '@client/src/features/s2s/types';

interface SessionStageProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  view: S2SSessionView;
  onToggleMic: () => void;
  onToggleCamera: () => Promise<boolean>;
  onInterrupt: () => void;
  onStop: () => void;
  onAsk: (text: string) => boolean;
  onActionTest: (text: string) => boolean;
}

export function SessionStage({
  videoRef,
  view,
  onToggleMic,
  onToggleCamera,
  onInterrupt,
  onStop,
  onAsk,
  onActionTest,
}: SessionStageProps) {
  const [askInput, setAskInput] = useState('');
  const [actionInput, setActionInput] = useState('');
  const [needsPlay, setNeedsPlay] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';
  const hasVideoSize =
    view.metrics.videoWidth > 0 && view.metrics.videoHeight > 0;
  const ratio = hasVideoSize
    ? view.metrics.videoWidth / view.metrics.videoHeight
    : 16 / 9;
  const stageStyle = {
    aspectRatio: hasVideoSize
      ? `${view.metrics.videoWidth} / ${view.metrics.videoHeight}`
      : '16 / 9',
    width: '100%',
    maxWidth: `min(100%, calc(min(calc(100dvh - 240px), 860px) * ${ratio}))`,
    maxHeight: 'min(calc(100dvh - 240px), 860px)',
    minHeight: view.videoReady ? undefined : '360px',
    marginInline: 'auto',
  };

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

  const handleCamera = async (): Promise<void> => {
    if (cameraBusy) {
      return;
    }
    setCameraBusy(true);
    try {
      await onToggleCamera();
    } finally {
      setCameraBusy(false);
    }
  };

  const handleAsk = (): void => {
    const value = askInput.trim();
    if (!value) {
      return;
    }
    if (onAsk(value)) {
      setAskInput('');
    }
  };

  const handleActionTest = (): void => {
    const value = actionInput.trim();
    if (!value) {
      return;
    }
    if (onActionTest(value)) {
      setActionInput('');
    }
  };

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
            <div>
              <div className="text-[15px] font-medium">
                {view.phase === 'starting'
                  ? '正在接通实时链路'
                  : isLive
                    ? '数字人画面接入中'
                    : view.phase === 'error'
                      ? '本次会话启动失败'
                      : view.phase === 'ended'
                        ? '会话已结束'
                        : '会话未开始'}
              </div>
              <p className="mt-1 max-w-[420px] text-[12px] leading-relaxed text-muted-foreground">
                {view.error ||
                  (view.phase === 'idle'
                    ? '配置凭证与数字人形象后，点击开始会话即可听到她说话并看到口型同步的画面。'
                    : '正在等待 Vidu 渲染画面，通常需要几秒。')}
              </p>
            </div>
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
            <div className="absolute inset-x-0 bottom-0 bg-background/75 px-2 py-1 text-[9px] text-muted-foreground">
              摄像头输入
            </div>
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

      </div>

      <div className="panel flex flex-col gap-2 rounded-lg px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={view.micOn ? 'secondary' : 'outline'}
            size="sm"
            onClick={onToggleMic}
            disabled={!isLive}
            aria-pressed={view.micOn}
          >
            {view.micOn ? (
              <Mic className="mr-1.5 h-4 w-4" aria-hidden="true" />
            ) : (
              <MicOff className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            {view.micOn ? '闭麦' : '开麦'}
          </Button>
          <div
            className="flex items-center gap-2 rounded-full border border-border/60 bg-muted/30 px-2.5 py-1.5"
            aria-label={view.micOn ? '麦克风输入电平' : '麦克风已关闭'}
          >
            <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              输入电平
            </span>
            <div className="flex h-5 items-end gap-[3px]" aria-hidden="true">
              {Array.from({ length: 14 }).map((_, index) => {
                const active = view.micOn && view.micLevel * 14 > index + 1;
                return (
                  <span
                    key={index}
                    className={cn(
                      'w-[3px] rounded-full transition-all duration-150',
                      active ? 'bg-primary' : 'bg-foreground/20',
                    )}
                    style={{ height: `${5 + index * 0.9}px` }}
                  />
                );
              })}
            </div>
          </div>
          <Button
            variant={view.cameraOn ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => void handleCamera()}
            disabled={!isLive || cameraBusy}
            aria-pressed={view.cameraOn}
            title={
              !isLive
                ? '开始会话后可开启摄像头'
                : view.cameraOn
                  ? '关闭摄像头并停止向 Omni 发送视频'
                  : '开启摄像头并向 Omni 发送视频'
            }
          >
            {cameraBusy ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : view.cameraOn ? (
              <Camera className="mr-1.5 h-4 w-4" aria-hidden="true" />
            ) : (
              <CameraOff className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            {view.cameraOn ? '关摄像头' : '开摄像头'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={onInterrupt}
            disabled={!isLive}
          >
            <Hand className="mr-1.5 h-4 w-4" aria-hidden="true" />
            打断
          </Button>
          <span className="hidden text-[10px] text-muted-foreground md:inline">
            建议戴耳机，避免回声
          </span>

          <div className="flex min-w-[190px] flex-1 items-center gap-2">
            <Input
              value={askInput}
              onChange={(event) => setAskInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleAsk();
                }
              }}
              placeholder="文字提问（备用）"
              aria-label="文字提问"
              disabled={!isLive}
              className="h-9 bg-muted/40"
            />
            <Button
              variant="ghost"
              size="icon"
              aria-label="发送文字提问"
              onClick={handleAsk}
              disabled={!isLive || !askInput.trim()}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <Button
            variant={isLive ? 'destructive' : 'outline'}
            size="sm"
            onClick={onStop}
            disabled={!isLive}
          >
            <PhoneOff className="mr-1.5 h-4 w-4" aria-hidden="true" />
            挂断
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
          <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-status-warn">
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            动作测试
          </span>
          <div className="flex min-w-[190px] flex-1 items-center gap-2">
            <Input
              value={actionInput}
              onChange={(event) => setActionInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleActionTest();
                }
              }}
              placeholder="直接发 type=9，例如：朝镜头挥挥手"
              aria-label="动作测试"
              disabled={!isLive}
              className="h-9 bg-muted/40"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={handleActionTest}
              disabled={!isLive || !actionInput.trim()}
            >
              <Zap className="mr-1.5 h-4 w-4" aria-hidden="true" />
              下发 type9
            </Button>
          </div>
          <span className="hidden text-[10px] text-muted-foreground md:inline">
            跳过模型，直接验证 Vidu 动作
          </span>
        </div>
      </div>
    </section>
  );
}
