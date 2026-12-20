import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import {
  ActionSettingsSection,
  IdleMotionSettingsSection,
  LlmSettingsSection,
  MinimaxTtsSettingsSection,
  QwenSettingsSection,
  ViduSettingsSection,
} from '@client/src/components/s2s/settings-sections';
import { VoiceSettingsSection } from '@client/src/components/s2s/voice-settings-section';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Form } from '@client/src/components/ui/form';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import {
  settingsSchema,
  toFormValues,
  toUpdateRequest,
  type SettingsFormValues,
} from '@client/src/features/s2s/settings-schema';
import type {
  S2STestResult,
  S2STestTarget,
  UpdateS2SConfigRequest,
} from '@shared/api.interface';

type ClearKeyTarget = 'vidu' | 'qwen' | 'llm' | 'minimax';

const CLEAR_KEY_REQUESTS: Record<ClearKeyTarget, UpdateS2SConfigRequest> = {
  vidu: { clearViduApiKey: true },
  qwen: { clearQwenApiKey: true },
  llm: { clearLlmApiKey: true },
  minimax: { clearMinimaxApiKey: true },
};

const CLEAR_KEY_TOASTS: Record<ClearKeyTarget, string> = {
  vidu: '已恢复默认 Vidu Key',
  qwen: '已恢复默认 Qwen Key',
  llm: '已恢复默认 LLM Key',
  minimax: '已恢复默认 MiniMax TTS Key',
};

const SettingsPage = () => {
  const queryClient = useQueryClient();
  const configQuery = useQuery({
    queryKey: ['s2s', 'config'],
    queryFn: s2sApi.getConfig,
    retry: false,
  });
  const config = configQuery.data;

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      viduApiKey: '',
      viduHost: 'api.vidu.cn',
      qwenApiKey: '',
      llmApiKey: '',
      llmBaseUrl: 'https://api.abliteration.ai/v1',
      llmModel: 'abliterated-model',
      minimaxApiKey: '',
      minimaxBaseUrl: 'https://api.minimax.cn/v1',
      minimaxTtsModel: 'speech-2.8-turbo',
      qwenSite: 'qwencloud',
      qwenWorkspace: '',
      qwenRegion: 'ap-southeast-1',
      qwenModel: 'qwen3.5-omni-flash-realtime',
      qwenVoice: 'Tina',
      qwenTemperature: '0.2',
      actionMaxPerReply: '1',
      idleMotionEnabled: true,
      idleMotionSource: 'custom',
      idleMotionInterval: '10',
      idleMotionRestAfter: '5',
      jitterMs: '400',
    },
  });

  const [testResults, setTestResults] = useState<
    Partial<Record<S2STestTarget, S2STestResult>>
  >({});
  const [sdkState, setSdkState] = useState<'idle' | 'loading' | 'ok' | 'error'>(
    'idle',
  );

  const checkArtcSdk = async (): Promise<void> => {
    setSdkState('loading');
    try {
      const mod = await import('aliyun-rtc-sdk');
      setSdkState(mod.default ? 'ok' : 'error');
    } catch {
      setSdkState('error');
    }
  };

  useEffect(() => {
    if (config && !form.formState.isDirty) {
      form.reset(toFormValues(config));
    }
  }, [config, form]);

  const saveMutation = useMutation({
    mutationFn: s2sApi.updateConfig,
    retry: false,
    onSuccess: (updated) => {
      queryClient.setQueryData(['s2s', 'config'], updated);
      form.reset(toFormValues(updated));
      toast.success('配置已保存');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '保存失败'));
    },
  });

  const clearKeyMutation = useMutation({
    mutationFn: (target: ClearKeyTarget) =>
      s2sApi.updateConfig(CLEAR_KEY_REQUESTS[target]),
    retry: false,
    onSuccess: (updated, target) => {
      queryClient.setQueryData(['s2s', 'config'], updated);
      form.reset(toFormValues(updated));
      toast.success(CLEAR_KEY_TOASTS[target]);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '恢复默认 Key 失败'));
    },
  });

  const testMutation = useMutation({
    mutationFn: s2sApi.testConfig,
    retry: false,
    onSuccess: (result, variables) => {
      setTestResults((previous) => ({ ...previous, [variables.target]: result }));
      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '连通性测试失败'));
    },
  });

  const onSubmit: SubmitHandler<SettingsFormValues> = (values) => {
    saveMutation.mutate(toUpdateRequest(values));
  };

  if (configQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1180px] px-4 py-6 lg:px-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-3 h-4 w-80" />
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-5">
            <Skeleton className="h-[280px] rounded-lg" />
            <Skeleton className="h-[420px] rounded-lg" />
          </div>
          <Skeleton className="h-[360px] rounded-lg" />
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

  const renderTestResult = (target: S2STestTarget): React.ReactNode => {
    const result = testResults[target];
    if (!result) {
      return null;
    }
    return (
      <div
        className={
          result.ok
            ? 'rounded-md border border-status-ok/40 bg-status-ok/10 px-2.5 py-2 text-[11px] text-status-ok'
            : 'rounded-md border border-status-live/40 bg-status-live/10 px-2.5 py-2 text-[11px] text-status-live'
        }
      >
        <div className="flex items-center gap-1.5">
          {result.ok ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{result.message}</span>
          <span className="tnum ml-auto">{result.latencyMs}ms</span>
        </div>
        {result.detail ? (
          <div className="mt-1 break-words text-[10px] opacity-80">{result.detail}</div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1180px] flex-col gap-5 px-4 py-6 lg:px-6">
      <header>
        <h1 className="font-display text-[24px] font-semibold">全局配置</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          凭证、音色、空闲动作、动作与缓冲参数统一在这里维护；人设、形象和空闲动作清单请到「人设库」管理。默认 Key 对所有登录用户可用，填写自己的 Key 只覆盖当前账号。凭证只保存在服务端，页面不会回显明文，保存后立即生效于下一场会话。
        </p>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-5"
          >
            <ViduSettingsSection
              control={form.control}
              viduKeyConfigured={config.viduApiKeySet}
              qwenKeyConfigured={config.qwenApiKeySet}
              viduKeyOwn={config.viduApiKeyOwn}
            />
            <QwenSettingsSection
              control={form.control}
              viduKeyConfigured={config.viduApiKeySet}
              qwenKeyConfigured={config.qwenApiKeySet}
              qwenKeyOwn={config.qwenApiKeyOwn}
            />
            <LlmSettingsSection
              control={form.control}
              viduKeyConfigured={config.viduApiKeySet}
              qwenKeyConfigured={config.qwenApiKeySet}
              llmKeyConfigured={config.llmApiKeySet}
              llmKeyOwn={config.llmApiKeyOwn}
            />
            <MinimaxTtsSettingsSection
              control={form.control}
              viduKeyConfigured={config.viduApiKeySet}
              qwenKeyConfigured={config.qwenApiKeySet}
              minimaxKeyConfigured={config.minimaxApiKeySet}
              minimaxKeyOwn={config.minimaxApiKeyOwn}
            />
            <VoiceSettingsSection
              control={form.control}
              qwenKeyConfigured={config.qwenApiKeySet}
            />
            <IdleMotionSettingsSection
              control={form.control}
              viduKeyConfigured={config.viduApiKeySet}
              qwenKeyConfigured={config.qwenApiKeySet}
            />
            <ActionSettingsSection
              control={form.control}
              viduKeyConfigured={config.viduApiKeySet}
              qwenKeyConfigured={config.qwenApiKeySet}
            />
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => form.reset(toFormValues(config))}
                disabled={saveMutation.isPending}
              >
                放弃修改
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                )}
                保存配置
              </Button>
            </div>
          </form>
        </Form>

        <aside className="space-y-4 lg:sticky lg:top-5">
          <section className="panel rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-medium">凭证状态</div>
              <Badge
                variant="outline"
                className={
                  config.ready.vidu &&
                  config.ready.qwen &&
                  config.ready.llm &&
                  config.ready.tts
                    ? 'border-status-ok/40 text-status-ok'
                    : 'border-status-warn/40 text-status-warn'
                }
              >
                {config.ready.vidu &&
                config.ready.qwen &&
                config.ready.llm &&
                config.ready.tts
                  ? '已就绪'
                  : '待完善'}
              </Badge>
            </div>
            <div className="mt-3 space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-2.5 py-2 text-[11px]">
                <span>Vidu API Key</span>
                <span className={config.viduApiKeySet ? 'text-status-ok' : 'text-muted-foreground'}>
                  {config.viduApiKeyOwn
                    ? '自己的 Key'
                    : config.viduApiKeySet
                      ? '默认 Key'
                      : '未配置'}
                </span>
              </div>
              {renderTestResult('vidu')}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => testMutation.mutate({ target: 'vidu' })}
                disabled={testMutation.isPending}
              >
                {testMutation.isPending && testMutation.variables?.target === 'vidu' ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                测试 Vidu 凭证
              </Button>
              {config.viduApiKeyOwn ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start px-2 text-[11px]"
                  onClick={() => clearKeyMutation.mutate('vidu')}
                  disabled={clearKeyMutation.isPending}
                >
                  {clearKeyMutation.isPending &&
                  clearKeyMutation.variables === 'vidu' ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  恢复默认 Vidu Key
                </Button>
              ) : null}

              <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-2.5 py-2 text-[11px]">
                <span>Qwen 凭证</span>
                <span className={config.qwenApiKeySet ? 'text-status-ok' : 'text-muted-foreground'}>
                  {config.qwenApiKeyOwn
                    ? '自己的 Key'
                    : config.qwenApiKeySet
                      ? '默认 Key'
                      : '未配置'}
                </span>
              </div>
              {renderTestResult('qwen')}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => testMutation.mutate({ target: 'qwen' })}
                disabled={testMutation.isPending}
              >
                {testMutation.isPending && testMutation.variables?.target === 'qwen' ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                测试 Qwen 凭证
              </Button>
              {config.qwenApiKeyOwn ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start px-2 text-[11px]"
                  onClick={() => clearKeyMutation.mutate('qwen')}
                  disabled={clearKeyMutation.isPending}
                >
                  {clearKeyMutation.isPending &&
                  clearKeyMutation.variables === 'qwen' ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  恢复默认 Qwen Key
                </Button>
              ) : null}

              <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-2.5 py-2 text-[11px]">
                <span>LLM 凭证</span>
                <span className={config.llmApiKeySet ? 'text-status-ok' : 'text-muted-foreground'}>
                  {config.llmApiKeyOwn
                    ? '自己的 Key'
                    : config.llmApiKeySet
                      ? '默认 Key'
                      : '未配置'}
                </span>
              </div>
              {renderTestResult('llm')}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => testMutation.mutate({ target: 'llm' })}
                disabled={testMutation.isPending}
              >
                {testMutation.isPending && testMutation.variables?.target === 'llm' ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                {testMutation.isPending && testMutation.variables?.target === 'llm'
                  ? '正在测试 LLM…'
                  : '测试 LLM 凭证'}
              </Button>
              {config.llmApiKeyOwn ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start px-2 text-[11px]"
                  onClick={() => clearKeyMutation.mutate('llm')}
                  disabled={clearKeyMutation.isPending}
                >
                  {clearKeyMutation.isPending &&
                  clearKeyMutation.variables === 'llm' ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  恢复默认 LLM Key
                </Button>
              ) : null}

              <div className="flex items-center justify-between gap-2 rounded-md border border-border/70 px-2.5 py-2 text-[11px]">
                <span>MiniMax TTS 凭证</span>
                <span className={config.minimaxApiKeySet ? 'text-status-ok' : 'text-muted-foreground'}>
                  {config.minimaxApiKeyOwn
                    ? '自己的 Key'
                    : config.minimaxApiKeySet
                      ? '默认 Key'
                      : '未配置'}
                </span>
              </div>
              {renderTestResult('tts')}
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => testMutation.mutate({ target: 'tts' })}
                disabled={testMutation.isPending}
              >
                {testMutation.isPending && testMutation.variables?.target === 'tts' ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                {testMutation.isPending && testMutation.variables?.target === 'tts'
                  ? '正在测试 MiniMax TTS…'
                  : '测试 MiniMax TTS 凭证'}
              </Button>
              {config.minimaxApiKeyOwn ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start px-2 text-[11px]"
                  onClick={() => clearKeyMutation.mutate('minimax')}
                  disabled={clearKeyMutation.isPending}
                >
                  {clearKeyMutation.isPending &&
                  clearKeyMutation.variables === 'minimax' ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : null}
                  恢复默认 MiniMax TTS Key
                </Button>
              ) : null}
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                测试使用当前生效的凭证；修改后先保存再测试。默认 Key 对所有登录用户可用，自己的 Key 只影响当前账号。
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start px-2 text-[11px]"
                onClick={() => void checkArtcSdk()}
                disabled={sdkState === 'loading'}
              >
                {sdkState === 'loading' ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : null}
                {sdkState === 'idle'
                  ? '检查 ARTC 播放 SDK'
                  : sdkState === 'ok'
                    ? 'ARTC SDK 已加载'
                    : sdkState === 'error'
                      ? 'ARTC SDK 加载失败'
                      : '加载中…'}
              </Button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};

export default SettingsPage;
