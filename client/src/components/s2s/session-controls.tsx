import {
  Camera,
  CameraOff,
  Hand,
  Loader2,
  Mic,
  MicOff,
  Music2,
  Send,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { logger } from '@lark-apaas/client-toolkit/logger';

import { BgmPlayer } from '@client/src/features/s2s/bgm-player';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { cn } from '@client/src/lib/utils';
import type { S2SSessionView } from '@client/src/features/s2s/types';

interface SessionControlsProps {
  view: S2SSessionView;
  textOnly?: boolean;
  onToggleMic: () => void;
  onToggleCamera: () => Promise<boolean>;
  onInterrupt: () => void;
  onAsk: (text: string) => boolean;
  onActionTest: (text: string) => boolean;
}

export function SessionControls({
  view,
  textOnly = false,
  onToggleMic,
  onToggleCamera,
  onInterrupt,
  onAsk,
  onActionTest,
}: SessionControlsProps) {
  const [askInput, setAskInput] = useState('');
  const [actionInput, setActionInput] = useState('');
  const [cameraBusy, setCameraBusy] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const bgmRef = useRef<BgmPlayer | null>(null);
  const isLive = view.phase === 'live';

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
    <div className="panel flex shrink-0 flex-col gap-2 rounded-lg px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {!textOnly ? (
          <>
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
          </>
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          onClick={onInterrupt}
          disabled={!isLive}
        >
          <Hand className="mr-1.5 h-4 w-4" aria-hidden="true" />
          打断
        </Button>
        <div className="flex min-w-[160px] flex-1 items-center gap-2">
          <Input
            value={askInput}
            onChange={(event) => setAskInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                handleAsk();
              }
            }}
            placeholder={textOnly ? '输入文字开始对话' : '文字提问'}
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
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
        <div className="flex min-w-[160px] flex-1 items-center gap-2">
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
  );
}
