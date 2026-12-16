import dayjs from 'dayjs';
import {
  AlertCircle,
  Loader2,
  PhoneOff,
  Play,
  RefreshCw,
  Settings2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import { SessionPanel } from '@client/src/components/s2s/session-panel';
import { SessionStage } from '@client/src/components/s2s/session-stage';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { cn } from '@client/src/lib/utils';
import { useS2SSession } from '@client/src/hooks/use-s2s-session';
import { PHASE_META, formatDuration } from '@client/src/features/s2s/format';

const ConsolePage = () => {
  const navigate = useNavigate();
  const {
    videoRef,
    view,
    start,
    stop,
    toggleMic,
    interrupt,
    askText,
    sendActionTest,
  } = useS2SSession();

  const configQuery = useQuery({
    queryKey: ['s2s', 'config'],
    queryFn: s2sApi.getConfig,
    retry: false,
  });
  const config = configQuery.data;

  const phaseMeta = PHASE_META[view.phase];
  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';
  const canStart =
    !isLive &&
    !isBusy &&
    Boolean(config?.ready.vidu && config?.ready.qwen && config.avatarId);

  const handleStart = async (): Promise<void> => {
    if (!config) {
      return;
    }
    if (!config.ready.vidu || !config.ready.qwen) {
      toast.error('请先在全局配置填写 Vidu 与 Qwen 凭证');
      navigate('/settings');
      return;
    }
    if (!config.avatarId) {
      toast.error('请先在全局配置选择数字人形象');
      navigate('/settings');
      return;
    }
    try {
      await start({
        engine: 'qwen',
        avatarId: config.avatarId,
        avatarLabel: config.avatarLabel || config.avatarId,
        voice: config.qwenVoice || 'Tina',
        persona: config.persona.trim() || undefined,
        jitterMs: config.jitterMs,
        actionMaxPerReply: config.actionMaxPerReply,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '会话启动失败');
    }
  };

  const handleStop = async (): Promise<void> => {
    try {
      await stop();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '挂断失败');
    }
  };

  const handleAsk = (text: string): boolean => {
    const sent = askText(text);
    if (!sent) {
      toast.error('文字提问未发送：实时会话尚未就绪');
    }
    return sent;
  };

  const handleActionTest = (text: string): boolean => {
    const sent = sendActionTest(text);
    if (!sent) {
      toast.error('动作测试未发送：实时会话尚未就绪');
    }
    return sent;
  };

  if (configQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] px-4 py-6 lg:px-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="mt-3 h-4 w-96" />
        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Skeleton className="h-[560px] rounded-lg" />
          <Skeleton className="h-[560px] rounded-lg" />
        </div>
      </div>
    );
  }

  if (configQuery.isError || !config) {
    return (
      <div className="mx-auto flex min-h-full w-full max-w-[720px] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
        <AlertCircle className="h-8 w-8 text-status-live" aria-hidden="true" />
        <div className="text-[15px] font-medium">读取配置失败</div>
        <p className="text-[12px] text-muted-foreground">
          {getApiErrorMessage(configQuery.error, '请稍后重试')}
        </p>
        <Button variant="outline" onClick={() => void configQuery.refetch()}>
          <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
          重新读取
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1600px] flex-col gap-4 px-4 py-5 lg:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[24px] font-semibold">实时语音体验台</h1>
            <Badge
              variant="outline"
              className={cn('gap-1.5 border-current/30', phaseMeta.tone)}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  phaseMeta.dot,
                  view.phase === 'live' && 'signal-dot',
                )}
                aria-hidden="true"
              />
              {phaseMeta.label}
            </Badge>
            {isLive ? (
              <span className="tnum text-[12px] text-muted-foreground">
                {formatDuration(view.metrics.durationSec)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Qwen-Omni Realtime 负责听与说，Vidu S3 数字人负责演。
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span>
              形象
              <span className="ml-1 text-foreground">
                {config.avatarLabel || config.avatarId || '未配置'}
              </span>
            </span>
            <span>
              音色
              <span className="ml-1 text-foreground">
                {config.qwenVoice || 'Tina'}
              </span>
            </span>
            <span>
              人设
              <span className="ml-1 text-foreground">
                {config.persona.trim() ? '自定义' : '默认'}
              </span>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/settings">
              <Settings2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              全局配置
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/sessions">会话记录</Link>
          </Button>
          {isLive ? (
            <Button variant="destructive" onClick={() => void handleStop()}>
              <PhoneOff className="mr-1.5 h-4 w-4" aria-hidden="true" />
              挂断
            </Button>
          ) : (
            <Button onClick={() => void handleStart()} disabled={!canStart || isBusy}>
              {isBusy ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              {view.phase === 'starting' ? '连接中' : '开始会话'}
            </Button>
          )}
        </div>
      </header>

      <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <SessionStage
          videoRef={videoRef}
          view={view}
          avatarLabel={config.avatarLabel || config.avatarId}
          voice={config.qwenVoice || 'Tina'}
          onToggleMic={() => toggleMic()}
          onInterrupt={() => void interrupt()}
          onStop={() => void handleStop()}
          onAsk={handleAsk}
          onActionTest={handleActionTest}
        />
        <aside className="panel flex h-[560px] flex-col rounded-lg lg:h-auto">
          <SessionPanel
            view={view}
            config={config}
            avatarId={config.avatarId}
            avatarsError={false}
          />
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <span className="tnum">
          {view.phase === 'ended' && view.metrics.durationSec > 0
            ? `上次会话 ${formatDuration(view.metrics.durationSec)} · ${dayjs().format('HH:mm')}`
            : ''}
        </span>
        <span>实时链路：浏览器 ↔ Qwen ↔ Vidu ↔ ARTC</span>
      </div>
    </div>
  );
};

export default ConsolePage;
