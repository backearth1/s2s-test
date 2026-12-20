import {
  AlertCircle,
  Loader2,
  PhoneOff,
  Play,
  RefreshCw,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import { PersonaSelect } from '@client/src/components/s2s/persona-select';
import { SessionControls } from '@client/src/components/s2s/session-controls';
import { SessionPanel } from '@client/src/components/s2s/session-panel';
import { SessionStage } from '@client/src/components/s2s/session-stage';
import { ViduModelSwitch } from '@client/src/components/s2s/vidu-model-switch';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useS2SSession } from '@client/src/hooks/use-s2s-session';
import type { S2SViduModel } from '@shared/api.interface';

const ConsolePage = () => {
  const navigate = useNavigate();
  const {
    videoRef,
    view,
    start,
    stop,
    toggleMic,
    toggleCamera,
    interrupt,
    askText,
    sendActionTest,
  } = useS2SSession();

  const [personaId, setPersonaId] = useState('');
  const [viduModel, setViduModel] = useState<S2SViduModel>('vidu-s2');
  const configQuery = useQuery({
    queryKey: ['s2s', 'config'],
    queryFn: s2sApi.getConfig,
    retry: false,
  });
  const config = configQuery.data;
  const personasQuery = useQuery({
    queryKey: ['s2s', 'personas'],
    queryFn: s2sApi.listPersonas,
    retry: false,
  });
  const avatarsQuery = useQuery({
    queryKey: ['s2s', 'avatars'],
    queryFn: s2sApi.listAvatars,
    retry: false,
  });
  const personaItems = personasQuery.data?.items ?? [];
  const avatars = avatarsQuery.data?.items ?? [];
  const selectedPersona =
    personaItems.find((item) => item.id === personaId) ?? null;

  useEffect(() => {
    const items = personasQuery.data?.items;
    if (!items) {
      return;
    }
    if (personaId && items.some((item) => item.id === personaId)) {
      return;
    }
    const nextId = items[0]?.id ?? '';
    if (nextId !== personaId) {
      setPersonaId(nextId);
    }
  }, [personaId, personasQuery.data]);

  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';
  const canStart =
    !isLive &&
    !isBusy &&
    Boolean(
      config?.ready.vidu &&
        config?.ready.qwen &&
        selectedPersona?.avatarId,
    );

  const handleStart = async (): Promise<void> => {
    if (!config) {
      return;
    }
    if (!config.ready.vidu || !config.ready.qwen) {
      toast.error('请先在全局配置填写 Vidu 与 Qwen 凭证');
      navigate('/settings');
      return;
    }
    if (!selectedPersona) {
      toast.error('请先选择人设');
      navigate('/personas');
      return;
    }
    const avatarId = selectedPersona.avatarId.trim();
    if (!avatarId) {
      toast.error('所选人设还没有绑定数字人形象，请先到人设库补充');
      navigate('/personas');
      return;
    }
    try {
      await start({
        engine: 'qwen',
        personaId: selectedPersona.id,
        avatarId,
        avatarLabel: selectedPersona.avatarLabel.trim() || avatarId,
        voice: selectedPersona.voice.trim() || 'Tina',
        persona: selectedPersona.persona.trim() || undefined,
        viduModel,
        jitterMs: config.jitterMs,
        actionEnabled:
          selectedPersona.intentActionEnabled &&
          selectedPersona.intentActionDescription.trim().length > 0,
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

  const handleToggleCamera = async (): Promise<boolean> => {
    try {
      return await toggleCamera();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '摄像头切换失败');
      return false;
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
      <div className="flex min-h-full flex-col lg:h-dvh lg:min-h-0 lg:flex-row">
        <Skeleton className="h-[62dvh] w-full rounded-none lg:h-full lg:w-[420px]" />
        <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:p-5">
          <Skeleton className="h-14 rounded-lg" />
          <Skeleton className="min-h-[320px] flex-1 rounded-lg" />
          <Skeleton className="h-24 rounded-lg" />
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
    <div className="flex min-h-full flex-col lg:h-dvh lg:min-h-0 lg:flex-row">
      <div className="flex h-[62dvh] w-full shrink-0 justify-center lg:h-full lg:w-auto">
        <SessionStage videoRef={videoRef} view={view} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:overflow-y-auto lg:p-5">
        <div className="panel flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-lg px-3 py-2.5">
          <div className="mr-auto min-w-0">
            <PersonaSelect
              personas={personaItems}
              avatars={avatars}
              value={personaId}
              loading={personasQuery.isLoading}
              error={personasQuery.isError}
              disabled={isLive || isBusy}
              onChange={setPersonaId}
            />
          </div>
          <ViduModelSwitch
            value={viduModel}
            onChange={setViduModel}
            disabled={isLive || isBusy}
          />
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

        <aside className="panel flex min-h-[320px] flex-1 flex-col overflow-hidden rounded-lg">
          <SessionPanel
            view={view}
            config={config}
            avatarId={selectedPersona?.avatarId ?? ''}
            mode="qwen"
          />
        </aside>

        <SessionControls
          view={view}
          onToggleMic={() => toggleMic()}
          onToggleCamera={handleToggleCamera}
          onInterrupt={() => void interrupt()}
          onAsk={handleAsk}
          onActionTest={handleActionTest}
        />
      </div>
    </div>
  );
};

export default ConsolePage;
