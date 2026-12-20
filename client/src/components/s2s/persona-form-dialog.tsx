import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { toast } from 'sonner';

import { getDataloom } from '@lark-apaas/client-toolkit/dataloom';
import { logger } from '@lark-apaas/client-toolkit/logger';
import { getDefaultBucketId } from '@lark-apaas/client-toolkit/tools/storage';

import { s2sApi } from '@client/src/api/s2s';
import { ActionLibraryRuleList } from '@client/src/components/s2s/action-library-rule-list';
import { AvatarPicker } from '@client/src/components/s2s/avatar-picker';
import { IntentActionSection } from '@client/src/components/s2s/intent-action-section';
import { OfflineVideoRuleList } from '@client/src/components/s2s/offline-video-rule-list';
import { ReferenceImageRuleList } from '@client/src/components/s2s/reference-image-rule-list';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import {
  parseIdleMotionLines,
  personaSchema,
  toPersonaFormValues,
  type PersonaFormValues,
} from '@client/src/features/s2s/persona-schema';
import { qwenRealtimeVoiceRejection } from '@shared/api.interface';
import type {
  CreateS2SPersonaRequest,
  S2SActionLibrary,
  S2SAvatar,
  S2SPersona,
  S2SPersonaActionLibraryRule,
  S2SPersonaOfflineVideo,
  S2SPersonaReferenceRule,
  S2SReferenceAsset,
  S2SVoice,
} from '@shared/api.interface';

const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm']);
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

function getUploadErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    if (typeof record.error_msg === 'string' && record.error_msg.trim()) {
      return record.error_msg;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return '离线视频上传失败';
}

function getSaveErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message && !('response' in error)) {
    return error.message;
  }
  return getApiErrorMessage(error, '保存人设失败');
}

interface PersonaFormDialogProps {
  open: boolean;
  persona: S2SPersona | null;
  avatars: S2SAvatar[];
  voices: S2SVoice[];
  actionLibraries: S2SActionLibrary[];
  referenceAssets: S2SReferenceAsset[];
  avatarsLoading: boolean;
  avatarsError: boolean;
  voicesLoading: boolean;
  voicesError: boolean;
  actionLibrariesLoading: boolean;
  actionLibrariesError: boolean;
  referenceAssetsLoading: boolean;
  referenceAssetsError: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PersonaFormDialog({
  open,
  persona,
  avatars,
  voices,
  actionLibraries,
  referenceAssets,
  avatarsLoading,
  avatarsError,
  voicesLoading,
  voicesError,
  actionLibrariesLoading,
  actionLibrariesError,
  referenceAssetsLoading,
  referenceAssetsError,
  onOpenChange,
}: PersonaFormDialogProps) {
  const queryClient = useQueryClient();
  const [pendingFiles, setPendingFiles] = useState<Record<string, File>>({});
  const [videoErrors, setVideoErrors] = useState<Record<string, string>>({});
  const form = useForm<PersonaFormValues>({
    resolver: zodResolver(personaSchema),
    defaultValues: toPersonaFormValues(null),
  });

  useEffect(() => {
    if (open) {
      form.reset(toPersonaFormValues(persona));
      setPendingFiles({});
      setVideoErrors({});
    }
  }, [form, open, persona]);

  useEffect(() => {
    if (!open || persona || avatars.length === 0) {
      return;
    }
    if (form.getValues('avatarId')) {
      return;
    }
    const picked = avatars[Math.floor(Math.random() * avatars.length)];
    form.setValue('avatarId', picked.id, { shouldValidate: true });
    form.setValue('avatarLabel', picked.name);
  }, [avatars, form, open, persona]);

  const clearVideoMeta = (localId: string): void => {
    setPendingFiles((prev) => {
      if (!(localId in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[localId];
      return next;
    });
    setVideoErrors((prev) => {
      if (!(localId in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[localId];
      return next;
    });
  };

  const handleSelectFile = (
    localId: string,
    event: React.ChangeEvent<HTMLInputElement>,
  ): void => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!VIDEO_EXTENSIONS.has(extension)) {
      setVideoErrors((prev) => ({
        ...prev,
        [localId]: '仅支持 MP4、MOV、WebM 格式',
      }));
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setVideoErrors((prev) => ({
        ...prev,
        [localId]: '视频文件不能超过 100 MB',
      }));
      return;
    }
    if (file.name.length > 255) {
      setVideoErrors((prev) => ({
        ...prev,
        [localId]: '视频文件名不能超过 255 个字符',
      }));
      return;
    }
    setVideoErrors((prev) => {
      if (!(localId in prev)) {
        return prev;
      }
      const next = { ...prev };
      delete next[localId];
      return next;
    });
    setPendingFiles((prev) => ({ ...prev, [localId]: file }));
    const index = form
      .getValues('offlineVideos')
      .findIndex((item) => item.localId === localId);
    if (index >= 0) {
      form.setValue(`offlineVideos.${index}.fileName`, file.name, {
        shouldValidate: true,
      });
    }
  };

  const handleRemoveVideo = (localId: string): void => {
    clearVideoMeta(localId);
    const index = form
      .getValues('offlineVideos')
      .findIndex((item) => item.localId === localId);
    if (index < 0) {
      return;
    }
    form.setValue(`offlineVideos.${index}.fileName`, '', {
      shouldValidate: true,
    });
    form.setValue(`offlineVideos.${index}.bucketId`, '');
    form.setValue(`offlineVideos.${index}.filePath`, '');
  };

  const handleRemoveRow = (localId: string): void => {
    clearVideoMeta(localId);
  };

  const saveMutation = useMutation({
    mutationFn: async (values: PersonaFormValues) => {
      const offlineVideos: S2SPersonaOfflineVideo[] = [];
      let dataloom: Awaited<ReturnType<typeof getDataloom>> | null = null;
      let uploadedCount = 0;
      for (const item of values.offlineVideos) {
        const pendingFile = pendingFiles[item.localId];
        if (pendingFile) {
          if (uploadedCount > 0) {
            await new Promise<void>((resolve) => {
              window.setTimeout(resolve, 200);
            });
          }
          dataloom = dataloom ?? (await getDataloom());
          const bucketId = item.bucketId || getDefaultBucketId();
          const bucket = dataloom.storage.from(bucketId);
          const { data, error } = item.filePath
            ? await bucket.uploadFile(pendingFile, {
                filePath: item.filePath,
                upsert: true,
              })
            : await bucket.uploadFile(pendingFile);
          if (error || !data) {
            if (error) {
              logger.error('离线视频上传失败', error);
            }
            throw new Error(getUploadErrorMessage(error));
          }
          uploadedCount += 1;
          offlineVideos.push({
            triggerCondition: item.triggerCondition,
            bucketId: data.bucket_id,
            filePath: data.file_path,
            fileName: pendingFile.name,
          });
          continue;
        }
        if (!item.bucketId || !item.filePath || !item.fileName) {
          throw new Error('请为每个触发条件上传离线视频');
        }
        offlineVideos.push({
          triggerCondition: item.triggerCondition,
          bucketId: item.bucketId,
          filePath: item.filePath,
          fileName: item.fileName,
        });
      }

      const actionLibraryRules: S2SPersonaActionLibraryRule[] =
        values.actionLibraryRules.map((item) => ({
          triggerCondition: item.triggerCondition,
          actionLibraryId: item.actionLibraryId,
        }));
      const referenceImageRules: S2SPersonaReferenceRule[] =
        values.referenceImageRules.map((item) => ({
          triggerCondition: item.triggerCondition,
          kind: item.kind,
          referenceImageIds: item.referenceImageIds,
        }));

      const payload: CreateS2SPersonaRequest = {
        name: values.name,
        avatarId: values.avatarId,
        avatarLabel: values.avatarLabel,
        voice: values.voice,
        minimaxVoiceId: values.minimaxVoiceId.trim(),
        idleMotions: parseIdleMotionLines(values.idleMotionsText),
        persona: values.persona,
        intentActionEnabled: values.intentActionEnabled,
        intentActionDescription: values.intentActionDescription,
        offlineVideos,
        actionLibraryRules,
        referenceImageRules,
      };
      if (persona) {
        return s2sApi.updatePersona(persona.id, payload);
      }
      return s2sApi.createPersona(payload);
    },
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['s2s', 'personas'] });
      toast.success(persona ? '人设已更新' : '人设已创建');
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(getSaveErrorMessage(error));
    },
  });

  const onSubmit: SubmitHandler<PersonaFormValues> = (values) => {
    saveMutation.mutate(values);
  };

  const systemVoices = voices.filter((voice) => voice.source === 'system');
  const clonedVoices = voices.filter((voice) => voice.source === 'cloned');
  const selectedVoice = form.watch('voice');
  const selectedVoiceKnown = voices.some((voice) => voice.id === selectedVoice);
  const selectedVoiceError = qwenRealtimeVoiceRejection(selectedVoice);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>{persona ? '编辑人设' : '新建人设'}</DialogTitle>
          <DialogDescription>
            形象、人设文本、音色、意图动作 function call、离线视频、动作库与参考图触发规则跟随这条人设；模型、温度等其余参数继续使用全局配置。
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      人设名称
                      <span aria-hidden="true" className="ml-0.5 text-destructive">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        maxLength={80}
                        placeholder="例如：产品讲解员"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="voice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      音色
                      <span aria-hidden="true" className="ml-0.5 text-destructive">
                        *
                      </span>
                    </FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={voicesLoading || voices.length === 0}
                    >
                      <FormControl>
                        <SelectTrigger onBlur={field.onBlur} ref={field.ref}>
                          <SelectValue placeholder="选择音色" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="max-h-[320px]">
                        {selectedVoice && !selectedVoiceKnown ? (
                          <SelectItem value={selectedVoice}>
                            {selectedVoiceError
                              ? `${selectedVoice}（仅非实时，需更换）`
                              : selectedVoice}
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
                    {voicesLoading ? (
                      <p className="text-[11px] text-muted-foreground">
                        正在读取音色列表…
                      </p>
                    ) : null}
                    {voicesError ? (
                      <p className="text-[11px] text-status-live">
                        音色列表读取失败，可先使用系统音色。
                      </p>
                    ) : null}
                    {selectedVoiceError ? (
                      <p className="text-[11px] text-status-live">
                        {selectedVoiceError}
                      </p>
                    ) : null}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="minimaxVoiceId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>MiniMax TTS 音色 ID</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      maxLength={200}
                      placeholder="例如：female-shaonv"
                    />
                  </FormControl>
                  <FormDescription>
                    供 LLM+TTS 体验台使用；填写 MiniMax 控制台的 voice_id，留空时无法启动 LLM+TTS 体验台。
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="idleMotionsText"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>空闲状态动作库</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={5}
                      placeholder={'轻轻点头\n缓慢眨眼\n微微歪头'}
                      className="min-h-[120px] resize-y"
                    />
                  </FormControl>
                  <FormDescription>
                    每行一条自定义动作（1~200 字，最多 50 条）。创建会话时按 Vidu
                    idle_motion 的 source=custom 自定义动作集下发，留空使用平台默认小动作库。
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="avatarId"
              render={() => (
                <FormItem>
                  <FormLabel>
                    形象
                    <span aria-hidden="true" className="ml-0.5 text-destructive">
                      *
                    </span>
                  </FormLabel>
                  <AvatarPicker
                    avatars={avatars}
                    selectedId={form.watch('avatarId')}
                    selectedLabel={form.watch('avatarLabel')}
                    loading={avatarsLoading}
                    error={avatarsError}
                    disabled={saveMutation.isPending}
                    label="人设形象"
                    hint="每条人设可使用不同形象；默认只展示已选形象，展开形象库可更换。"
                    onSelect={(avatar) => {
                      form.setValue('avatarId', avatar.id, {
                        shouldValidate: true,
                      });
                      form.setValue('avatarLabel', avatar.name);
                    }}
                    onRefresh={() =>
                      void queryClient.invalidateQueries({
                        queryKey: ['s2s', 'avatars'],
                      })
                    }
                  />
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="persona"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    人设文本
                    <span aria-hidden="true" className="ml-0.5 text-destructive">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={9}
                      maxLength={12000}
                      placeholder="描述这个角色的身份、说话方式、情绪和边界。例如：你是一位耐心、专业的产品讲解员…"
                      className="min-h-[220px] resize-y"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <IntentActionSection
              form={form}
              disabled={saveMutation.isPending}
            />

            <OfflineVideoRuleList
              form={form}
              pendingFiles={pendingFiles}
              videoErrors={videoErrors}
              disabled={saveMutation.isPending}
              onSelectFile={handleSelectFile}
              onRemoveVideo={handleRemoveVideo}
              onRemoveRow={handleRemoveRow}
            />

            <ActionLibraryRuleList
              form={form}
              libraries={actionLibraries}
              librariesLoading={actionLibrariesLoading}
              librariesError={actionLibrariesError}
              disabled={saveMutation.isPending}
            />

            <ReferenceImageRuleList
              form={form}
              referenceAssets={referenceAssets}
              referenceAssetsLoading={referenceAssetsLoading}
              referenceAssetsError={referenceAssetsError}
              disabled={saveMutation.isPending}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={saveMutation.isPending}
              >
                取消
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? (
                  <Loader2
                    className="mr-1.5 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
                )}
                {persona ? '保存修改' : '创建人设'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
