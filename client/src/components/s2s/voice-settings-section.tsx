import { useQuery } from '@tanstack/react-query';
import {
  AudioLines,
  Loader2,
  Play,
  RefreshCw,
  Square,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  useFormContext,
  useWatch,
  type Control,
} from 'react-hook-form';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import { Button } from '@client/src/components/ui/button';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Separator } from '@client/src/components/ui/separator';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { VoiceClonePanel } from '@client/src/components/s2s/voice-clone-panel';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import type { SettingsFormValues } from '@client/src/features/s2s/settings-schema';
import {
  DEFAULT_PREVIEW_TEXT,
  QwenVoicePreview,
  type VoicePreviewState,
} from '@client/src/features/s2s/qwen-voice-preview';
import { qwenRealtimeVoiceRejection, type S2SVoice } from '@shared/api.interface';

interface VoiceSettingsSectionProps {
  control: Control<SettingsFormValues>;
  qwenKeyConfigured: boolean;
}

function VoiceSectionHeader({
  onRefresh,
  refreshing,
}: {
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <AudioLines className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-[14px] font-medium">语音与音色</h2>
        </div>
        <p className="mt-1 text-[12px] text-muted-foreground">
          系统音色与复刻音色统一在这里选择；试听使用已保存的 Qwen 凭证和模型。
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="刷新音色列表"
        onClick={onRefresh}
        disabled={refreshing}
      >
        <RefreshCw
          className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
          aria-hidden="true"
        />
      </Button>
    </div>
  );
}

export function VoiceSettingsSection({
  control,
  qwenKeyConfigured,
}: VoiceSettingsSectionProps) {
  const form = useFormContext<SettingsFormValues>();
  const voicesQuery = useQuery({
    queryKey: ['s2s', 'voices'],
    queryFn: s2sApi.listVoices,
    retry: false,
    staleTime: 15000,
  });
  const voices = voicesQuery.data?.items ?? [];
  const selectedId = useWatch({ control, name: 'qwenVoice' });
  const selectedVoice = voices.find((voice) => voice.id === selectedId);
  const selectedVoiceError = qwenRealtimeVoiceRejection(selectedId);

  const previewRef = useRef<QwenVoicePreview | null>(null);
  const [previewVoiceId, setPreviewVoiceId] = useState('');
  const [previewState, setPreviewState] = useState<VoicePreviewState>('done');
  const [previewError, setPreviewError] = useState('');
  const [previewText, setPreviewText] = useState(DEFAULT_PREVIEW_TEXT);

  const stopPreview = (): void => {
    previewRef.current?.stop();
    previewRef.current = null;
    setPreviewVoiceId('');
    setPreviewState('done');
    setPreviewError('');
  };

  useEffect(() => {
    return () => {
      previewRef.current?.stop();
      previewRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (previewVoiceId && selectedId !== previewVoiceId) {
      stopPreview();
    }
  }, [previewVoiceId, selectedId]);

  const handlePreview = async (voice: S2SVoice): Promise<void> => {
    const isSame =
      previewVoiceId === voice.id &&
      (previewState === 'connecting' || previewState === 'playing');
    if (isSame) {
      stopPreview();
      return;
    }
    stopPreview();
    setPreviewVoiceId(voice.id);
    setPreviewState('connecting');
    setPreviewError('');
    const preview = new QwenVoicePreview(voice.id, previewText.trim(), {
      onState: (state, detail) => {
        setPreviewState(state);
        if (state === 'error') {
          const message = detail || '试听失败，请稍后重试';
          setPreviewError(message);
          toast.error(message);
        }
      },
    });
    previewRef.current = preview;
    try {
      await preview.start(async (offerSdp) => {
        const result = await s2sApi.exchangeVoicePreviewSdp(offerSdp);
        return result.sdp;
      });
    } catch (error) {
      stopPreview();
      toast.error(getApiErrorMessage(error, '试听失败，请稍后重试'));
    }
  };

  const systemVoices = voices.filter((voice) => voice.source === 'system');
  const clonedVoices = voices.filter((voice) => voice.source === 'cloned');
  const previewing =
    previewVoiceId === selectedId &&
    (previewState === 'connecting' || previewState === 'playing');

  return (
    <section className="panel rounded-lg p-5">
      <VoiceSectionHeader
        onRefresh={() => void voicesQuery.refetch()}
        refreshing={voicesQuery.isFetching}
      />

      {voicesQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <FormField
          control={control}
          name="qwenVoice"
          render={({ field }) => (
            <FormItem>
              <FormLabel>默认音色</FormLabel>
              <div className="flex flex-wrap items-start gap-2">
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger className="min-w-[240px] flex-1">
                      <SelectValue placeholder="选择音色" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent className="max-h-[340px]">
                    {selectedVoiceError && !selectedVoice ? (
                      <SelectItem value={selectedId}>
                        {selectedId}（仅非实时，需更换）
                      </SelectItem>
                    ) : null}
                    <SelectGroup>
                      <SelectLabel>系统音色</SelectLabel>
                      {systemVoices.map((voice) => (
                        <SelectItem key={voice.id} value={voice.id}>
                          {voice.label} · {voice.id}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                    {clonedVoices.length > 0 ? (
                      <SelectGroup>
                        <SelectLabel>复刻音色</SelectLabel>
                        {clonedVoices.map((voice) => (
                          <SelectItem key={voice.id} value={voice.id}>
                            {voice.label} · 复刻
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ) : null}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const voice =
                      selectedVoice ??
                      voices.find((item) => item.id === field.value);
                    if (voice) {
                      void handlePreview(voice);
                    }
                  }}
                  disabled={
                    !field.value ||
                    voices.length === 0 ||
                    previewText.trim().length === 0 ||
                    Boolean(selectedVoiceError)
                  }
                  aria-label={previewing ? '停止试听当前音色' : '试听当前音色'}
                >
                  {previewState === 'connecting' && previewing ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : previewing ? (
                    <Square className="mr-1.5 h-4 w-4" />
                  ) : (
                    <Play className="mr-1.5 h-4 w-4" />
                  )}
                  {previewing
                    ? previewState === 'connecting'
                      ? '连接中'
                      : '停止'
                    : '试听'}
                </Button>
              </div>
              <div className="mt-3 space-y-1.5">
                <label
                  htmlFor="voice-preview-text"
                  className="text-[12px] text-muted-foreground"
                >
                  试听文本
                </label>
                <Input
                  id="voice-preview-text"
                  value={previewText}
                  maxLength={200}
                  placeholder="输入试听时朗读的文本"
                  onChange={(event) => setPreviewText(event.target.value)}
                />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                <span>当前：{selectedVoice?.label ?? field.value ?? '未选择'}</span>
                {selectedVoice?.id ? <span>{selectedVoice.id}</span> : null}
                {selectedVoice?.gender ? <span>{selectedVoice.gender}</span> : null}
                {selectedVoice?.style ? <span>{selectedVoice.style}</span> : null}
              </div>
              {selectedVoiceError ? (
                <p className="text-[11px] text-status-live">
                  {selectedVoiceError}
                </p>
              ) : null}
              <FormMessage />
              {previewError ? (
                <div className="text-[11px] text-status-live">{previewError}</div>
              ) : null}
            </FormItem>
          )}
        />
      )}

      {voicesQuery.data?.clonedError ? (
        <div className="mt-3 rounded-md border border-status-warn/30 bg-status-warn/10 px-2.5 py-2 text-[11px] text-status-warn">
          复刻音色暂不可用：{voicesQuery.data.clonedError}
        </div>
      ) : null}

      <Separator className="my-5" />

      <VoiceClonePanel
        qwenKeyConfigured={qwenKeyConfigured}
        onCloned={(voice) => {
          form.setValue('qwenVoice', voice.id, {
            shouldDirty: true,
            shouldValidate: true,
          });
        }}
      />
    </section>
  );
}
