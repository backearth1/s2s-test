import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileVideo, Loader2, Save, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { toast } from 'sonner';

import { getDataloom } from '@lark-apaas/client-toolkit/dataloom';
import { logger } from '@lark-apaas/client-toolkit/logger';
import { getDefaultBucketId } from '@lark-apaas/client-toolkit/tools/storage';

import { s2sApi } from '@client/src/api/s2s';
import { AvatarPicker } from '@client/src/components/s2s/avatar-picker';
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
  personaSchema,
  toPersonaFormValues,
  type PersonaFormValues,
} from '@client/src/features/s2s/persona-schema';
import type {
  CreateS2SPersonaRequest,
  S2SAvatar,
  S2SPersona,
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
  avatarsLoading: boolean;
  avatarsError: boolean;
  voicesLoading: boolean;
  voicesError: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PersonaFormDialog({
  open,
  persona,
  avatars,
  voices,
  avatarsLoading,
  avatarsError,
  voicesLoading,
  voicesError,
  onOpenChange,
}: PersonaFormDialogProps) {
  const queryClient = useQueryClient();
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoName, setVideoName] = useState('');
  const [videoError, setVideoError] = useState('');
  const form = useForm<PersonaFormValues>({
    resolver: zodResolver(personaSchema),
    defaultValues: toPersonaFormValues(null),
  });

  useEffect(() => {
    if (open) {
      form.reset(toPersonaFormValues(persona));
      setVideoFile(null);
      setVideoName(persona?.offlineVideoName ?? '');
      setVideoError('');
      if (videoInputRef.current) {
        videoInputRef.current.value = '';
      }
    }
  }, [form, open, persona]);

  const handleVideoChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ): void => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!VIDEO_EXTENSIONS.has(extension)) {
      setVideoError('仅支持 MP4、MOV、WebM 格式');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setVideoError('视频文件不能超过 100 MB');
      return;
    }
    if (file.name.length > 255) {
      setVideoError('视频文件名不能超过 255 个字符');
      return;
    }
    setVideoError('');
    setVideoFile(file);
    setVideoName(file.name);
  };

  const handleRemoveVideo = (): void => {
    setVideoFile(null);
    setVideoName('');
    setVideoError('');
    if (videoInputRef.current) {
      videoInputRef.current.value = '';
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (values: PersonaFormValues) => {
      let offlineVideoBucketId = '';
      let offlineVideoFilePath = '';
      let offlineVideoName = '';
      if (videoFile) {
        const dataloom = await getDataloom();
        const bucketId =
          persona?.offlineVideoBucketId || getDefaultBucketId();
        const bucket = dataloom.storage.from(bucketId);
        const { data, error } = persona?.offlineVideoFilePath
          ? await bucket.uploadFile(videoFile, {
              filePath: persona.offlineVideoFilePath,
              upsert: true,
            })
          : await bucket.uploadFile(videoFile);
        if (error || !data) {
          if (error) {
            logger.error('离线视频上传失败', error);
          }
          throw new Error(getUploadErrorMessage(error));
        }
        offlineVideoBucketId = data.bucket_id;
        offlineVideoFilePath = data.file_path;
        offlineVideoName = videoFile.name;
      } else if (
        videoName &&
        persona?.offlineVideoBucketId &&
        persona?.offlineVideoFilePath
      ) {
        offlineVideoBucketId = persona.offlineVideoBucketId;
        offlineVideoFilePath = persona.offlineVideoFilePath;
        offlineVideoName = videoName;
      }
      const payload: CreateS2SPersonaRequest = {
        name: values.name,
        avatarId: values.avatarId,
        avatarLabel: values.avatarLabel,
        voice: values.voice,
        persona: values.persona,
        triggerCondition: values.triggerCondition,
        ...(offlineVideoFilePath
          ? {
              offlineVideoBucketId,
              offlineVideoFilePath,
              offlineVideoName,
            }
          : {}),
      };
      if (persona) {
        return s2sApi.updatePersona(persona.id, {
          ...payload,
          ...(!offlineVideoFilePath && persona.offlineVideoFilePath
            ? { clearOfflineVideo: true }
            : {}),
        });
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
    const hasVideo = Boolean(
      videoFile ||
        (videoName && persona?.offlineVideoBucketId && persona?.offlineVideoFilePath),
    );
    if (hasVideo && !values.triggerCondition) {
      form.setError('triggerCondition', {
        message: '上传视频后请填写触发条件',
      });
      return;
    }
    if (!hasVideo && values.triggerCondition) {
      setVideoError('填写触发条件后请上传离线视频，或清空触发条件');
      return;
    }
    setVideoError('');
    saveMutation.mutate(values);
  };

  const systemVoices = voices.filter((voice) => voice.source === 'system');
  const clonedVoices = voices.filter((voice) => voice.source === 'cloned');
  const selectedVoice = form.watch('voice');
  const selectedVoiceKnown = voices.some((voice) => voice.id === selectedVoice);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[760px]">
        <DialogHeader>
          <DialogTitle>{persona ? '编辑人设' : '新建人设'}</DialogTitle>
          <DialogDescription>
            形象、人设文本、音色与离线视频跟随这条人设；模型、动作、温度等其余参数继续使用全局配置。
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
                            {selectedVoice}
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
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
                    loading={avatarsLoading}
                    error={avatarsError}
                    disabled={saveMutation.isPending}
                    label="人设形象"
                    hint="每条人设可以使用不同形象；来自 Vidu 资产库。"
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

            <div className="space-y-3 rounded-md border border-border/70 bg-muted/20 p-3.5">
              <div>
                <div className="text-[12px] font-medium">离线视频播放</div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                  用户问题命中触发条件时，Qwen 会调用 play_offline_video，Vidu 直播画面切换为该离线视频播放。
                </p>
              </div>

              <FormField
                control={form.control}
                name="triggerCondition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>触发条件</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={3}
                        maxLength={1000}
                        placeholder="例如：当用户说“跳个舞”“来段舞蹈”或明确要求你跳舞时"
                        className="min-h-[84px] resize-y"
                      />
                    </FormControl>
                    <FormDescription>
                      用自然语言描述触发场景，Qwen 根据用户问题判断是否命中。
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div>
                <div className="text-[12px] font-medium">离线视频</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                    className="hidden"
                    onChange={handleVideoChange}
                    aria-label="选择离线视频"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => videoInputRef.current?.click()}
                    disabled={saveMutation.isPending}
                  >
                    <Upload
                      className="mr-1.5 h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    {videoName ? '更换视频' : '上传视频'}
                  </Button>
                  {videoName ? (
                    <>
                      <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                        <FileVideo
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{videoName}</span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0"
                        aria-label="移除离线视频"
                        onClick={handleRemoveVideo}
                        disabled={saveMutation.isPending}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </>
                  ) : (
                    <span className="text-[11px] text-muted-foreground">
                      MP4 / MOV / WebM，≤100 MB
                    </span>
                  )}
                </div>
                {videoFile ? (
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    待保存上传 · {(videoFile.size / 1024 / 1024).toFixed(1)} MB
                  </div>
                ) : null}
                {videoError ? (
                  <div className="mt-1 text-[11px] text-status-live">
                    {videoError}
                  </div>
                ) : null}
              </div>
            </div>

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
