import {
  AlertCircle,
  ImagePlus,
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
import { ReferenceImagesDialog } from '@client/src/components/s2s/reference-images-dialog';
import { SessionPanel } from '@client/src/components/s2s/session-panel';
import { SessionStage } from '@client/src/components/s2s/session-stage';
import { ViduModelSwitch } from '@client/src/components/s2s/vidu-model-switch';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useS2SSession } from '@client/src/hooks/use-s2s-session';
import { referenceSetKey } from '@client/src/features/s2s/reference-images';
import type { S2SReferenceImage } from '@client/src/features/s2s/types';
import {
  resolveS2SViduModel,
  type S2SViduModel,
} from '@shared/api.interface';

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
    applyReferenceImages,
  } = useS2SSession();

  const [personaId, setPersonaId] = useState('');
  const [viduModelOverride, setViduModelOverride] =
    useState<S2SViduModel | null>(null);
  const [references, setReferences] = useState<S2SReferenceImage[]>([]);
  const [referenceDialogOpen, setReferenceDialogOpen] = useState(false);
  const [dispatchedReferenceKey, setDispatchedReferenceKey] = useState('');
  const [referenceDispatching, setReferenceDispatching] = useState(false);
  const [referenceClearing, setReferenceClearing] = useState(false);
  const configQuery = useQuery({
    queryKey: ['s2s', 'config'],
    queryFn: s2sApi.getConfig,
    retry: false,
  });
  const config = configQuery.data;
  const viduModel =
    viduModelOverride ?? resolveS2SViduModel(config?.viduModel);
  const personasQuery = useQuery({
    queryKey: ['s2s', 'personas'],
    queryFn: s2sApi.listPersonas,
    retry: false,
  });
  const personaItems = personasQuery.data?.items ?? [];
  const selectedPersona =
    personaItems.find((item) => item.id === personaId) ?? null;

  useEffect(() => {
    if (!personaId) {
      return;
    }
    const items = personasQuery.data?.items;
    if (!items) {
      return;
    }
    if (!items.some((item) => item.id === personaId)) {
      setPersonaId('');
    }
  }, [personaId, personasQuery.data]);

  const isLive = view.phase === 'live';
  const isBusy = view.phase === 'starting' || view.phase === 'ending';

  useEffect(() => {
    if (!isLive) {
      setDispatchedReferenceKey('');
      setReferenceDispatching(false);
      setReferenceClearing(false);
    }
  }, [isLive]);
  const referencesKey = referenceSetKey(references);
  const referenceDirty = referencesKey !== dispatchedReferenceKey;
  const referenceApplied = dispatchedReferenceKey !== '';
  const canStart =
    !isLive &&
    !isBusy &&
    Boolean(
      config?.ready.vidu &&
        config?.ready.qwen &&
        (selectedPersona?.avatarId || config.avatarId),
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
    const avatarId = selectedPersona?.avatarId || config.avatarId;
    if (!avatarId) {
      toast.error('请先在全局配置或人设库选择数字人形象');
      navigate(selectedPersona ? '/personas' : '/settings');
      return;
    }
    try {
      await start({
        engine: 'qwen',
        personaId: selectedPersona?.id,
        avatarId,
        avatarLabel:
          selectedPersona?.avatarLabel || config.avatarLabel || avatarId,
        voice: selectedPersona?.voice || config.qwenVoice || 'Tina',
        persona: selectedPersona?.persona || config.persona.trim() || undefined,
        viduModel,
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

  const handleSaveReferences = (images: S2SReferenceImage[]): void => {
    setReferences(images);
    toast.success(
      images.length > 0
        ? '参考图已保存，可在页面控制栏下发'
        : '参考图已清空',
    );
  };

  const handleDispatchReferences = async (): Promise<void> => {
    if (!isLive) {
      toast.error('请先开始会话再下发参考图');
      return;
    }
    if (referenceDispatching || referenceClearing) {
      return;
    }
    const images = references;
    setReferenceDispatching(true);
    try {
      const ok = await applyReferenceImages(images);
      if (!ok) {
        toast.error('参考图未生效');
        return;
      }
      setDispatchedReferenceKey(referenceSetKey(images));
      toast.success(images.length > 0 ? '参考图已下发' : '参考图已清空');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '参考图下发失败');
    } finally {
      setReferenceDispatching(false);
    }
  };

  const handleClearReferences = async (): Promise<void> => {
    if (!isLive) {
      toast.error('请先开始会话再清除参考图');
      return;
    }
    if (referenceDispatching || referenceClearing) {
      return;
    }
    setReferenceClearing(true);
    try {
      const ok = await applyReferenceImages([]);
      if (!ok) {
        toast.error('清除参考图失败');
        return;
      }
      setReferences([]);
      setDispatchedReferenceKey('');
      toast.success('参考图已清除');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '清除参考图失败');
    } finally {
      setReferenceClearing(false);
    }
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
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="mr-auto min-w-0">
          <PersonaSelect
            personas={personaItems}
            value={personaId}
            loading={personasQuery.isLoading}
            error={personasQuery.isError}
            disabled={isLive || isBusy}
            onChange={setPersonaId}
          />
        </div>
        <ViduModelSwitch
          value={viduModel}
          onChange={setViduModelOverride}
          disabled={isLive || isBusy}
        />
        <Button
          variant="outline"
          disabled={isBusy || referenceDispatching || referenceClearing}
          onClick={() => setReferenceDialogOpen(true)}
          title="选择并保存参考图，直播中在页面控制栏手动下发"
        >
          <ImagePlus className="mr-1.5 h-4 w-4" aria-hidden="true" />
          选择参考图
          {references.length > 0 ? (
            <span className="tnum ml-1 text-muted-foreground">
              {references.length}
            </span>
          ) : null}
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

      <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <SessionStage
          videoRef={videoRef}
          view={view}
          onToggleMic={() => toggleMic()}
          onToggleCamera={handleToggleCamera}
          onInterrupt={() => void interrupt()}
          onStop={() => void handleStop()}
          onAsk={handleAsk}
          onActionTest={handleActionTest}
          referenceCount={references.length}
          referenceDirty={referenceDirty}
          referenceApplied={referenceApplied}
          referenceBusy={referenceDispatching}
          referenceClearing={referenceClearing}
          onDispatchReferences={() => void handleDispatchReferences()}
          onClearReferences={() => void handleClearReferences()}
        />
        <aside className="panel flex h-[560px] flex-col rounded-lg">
          <SessionPanel
            view={view}
            config={config}
            avatarId={config.avatarId}
          />
        </aside>
      </div>

      <ReferenceImagesDialog
        open={referenceDialogOpen}
        value={references}
        onOpenChange={setReferenceDialogOpen}
        onSave={handleSaveReferences}
      />
    </div>
  );
};

export default ConsolePage;
