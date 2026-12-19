import {
  AudioLines,
  Camera,
  CameraOff,
  ExternalLink,
  Hand,
  Loader2,
  Mic,
  MicOff,
  Music2,
  PhoneOff,
  Radio,
  Send,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { resolveAppUrl } from '@lark-apaas/client-toolkit/utils/resolveAppUrl';
import { logger } from '@lark-apaas/client-toolkit/logger';

import { BgmPlayer } from '@client/src/features/s2s/bgm-player';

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
  referenceCount: number;
  referenceDirty: boolean;
  referenceApplied: boolean;
  referenceBusy: boolean;
  referenceClearing: boolean;
  onDispatchReferences: () => void;
  onClearReferences: () => void;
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
  referenceCount,
  referenceDirty,
  referenceApplied,
  referenceBusy,
  referenceClearing,
  onDispatchReferences,
  onClearReferences,
}: SessionStageProps) {
  const [askInput, setAskInput] = useState('');
  const [actionInput, setActionInput] = useState('');
  const [needsPlay, setNeedsPlay] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const bgmRef = useRef<BgmPlayer | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';
  const referenceDispatchLabel =
    referenceCount === 0 && referenceApplied
      ? '清空参考图'
      : referenceDirty || !referenceApplied
        ? '下发参考图'
        : '已下发参考图';
  const referenceCanDispatch =
    isLive && referenceDirty && !referenceBusy && !referenceClearing;
  const canClearReferences =
    isLive &&
    (referenceApplied || referenceCount > 0) &&
    !referenceBusy &&
    !referenceClearing;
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
    if (!isLive) {
      setBgmOn(false);
      return;
    }
    if (!bgmOn) {
      bgmRef.current?.stop();
      bgmRef.current = null;
      return;
    }
    const player = new BgmPlayer();
    bgmRef.current = player;
    void player.start().catch((error: unknown) => {
      logger.error('背景音乐启动失败', error);
      if (bgmRef.current === player) {
        bgmRef.current = null;
      }
      setBgmOn(false);
      toast.error('背景音乐启动失败');
    });
    return () => {
      player.stop();
      if (bgmRef.current === player) {
        bgmRef.current = null;
      }
    };
  }, [isLive, bgmOn]);

  useEffect(() => {
    bgmRef.current?.setDucked(view.speaking || view.userSpeaking);
  }, [view.speaking, view.userSpeaking, isLive, bgmOn]);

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
            className="flex items-center rounded-full border border-border/60 bg-muted/30 px-2 py-1.5"
            aria-label={view.micOn ? '麦克风输入电平' : '麦克风已关闭'}
          >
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
          <div className="flex min-w-[190px] flex-1 items-center gap-2">
            <Input
              value={askInput}
              onChange={(event) => setAskInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleAsk();
                }
              }}
              placeholder="文字提问"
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
          <div className="flex min-w-[190px] flex-1 items-center gap-2">
            <Input
              value={actionInput}
              onChange={(event) => setActionInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  handleActionTest();
                }
              }}
              placeholder="动作描述"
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
          <Button
            variant={referenceCanDispatch ? 'secondary' : 'outline'}
            size="sm"
            onClick={onDispatchReferences}
            disabled={
              !isLive || !referenceDirty || referenceBusy || referenceClearing
            }
            title={
              !isLive
                ? '开始会话后可下发参考图'
                : referenceBusy
                  ? '参考图下发中'
                  : referenceClearing
                    ? '参考图清除中'
                    : !referenceDirty
                      ? referenceCount > 0
                        ? '参考图与当前会话一致'
                        : '请先选择并保存参考图'
                      : '将已保存的参考图下发到当前会话'
            }
          >
            {referenceBusy ? (
              <Loader2
                className="mr-1.5 h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Upload className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            {referenceBusy ? '下发中' : referenceDispatchLabel}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onClearReferences}
            disabled={!canClearReferences}
            title={
              !isLive
                ? '开始会话后可清除参考图'
                : canClearReferences
                  ? '清除数字人当前参考图，指令为 remove'
                  : referenceClearing
                    ? '参考图清除中'
                    : referenceBusy
                      ? '参考图下发中'
                      : '当前没有可清除的参考图'
            }
          >
            {referenceClearing ? (
              <Loader2
                className="mr-1.5 h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            {referenceClearing ? '清除中' : '清除参考图'}
          </Button>
          <Button
            variant={bgmOn ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setBgmOn((current) => !current)}
            disabled={!isLive}
            aria-pressed={bgmOn}
            aria-label={bgmOn ? '关闭背景音乐' : '开启背景音乐'}
          >
            <Music2
              className={cn(
                'mr-1.5 h-4 w-4',
                bgmOn ? 'text-primary' : 'opacity-60',
              )}
              aria-hidden="true"
            />
            背景音乐
          </Button>
        </div>
      </div>
    </section>
  );
}
