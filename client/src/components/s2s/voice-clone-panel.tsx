import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { AudioLines, Loader2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { getDataloom } from '@lark-apaas/client-toolkit/dataloom';
import { logger } from '@lark-apaas/client-toolkit/logger';
import { getDefaultBucketId } from '@lark-apaas/client-toolkit/tools/storage';

import { s2sApi } from '@client/src/api/s2s';
import { Button } from '@client/src/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import type { S2SVoice } from '@shared/api.interface';

interface VoiceClonePanelProps {
  qwenKeyConfigured: boolean;
  onCloned: (voice: S2SVoice) => void;
}

const cloneSchema = z.object({
  preferredName: z
    .string()
    .trim()
    .min(1, '请填写音色标识')
    .max(12, '音色标识最多 12 个字符')
    .regex(/^[A-Za-z0-9_]+$/u, '仅支持字母、数字和下划线'),
});

type CloneFormValues = z.input<typeof cloneSchema>;

const AUDIO_EXTENSIONS = new Set(['wav', 'mp3', 'm4a']);
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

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
  return '参考音频上传失败';
}

function getCloneErrorMessage(error: unknown): string {
  if (
    error instanceof Error &&
    error.message &&
    !('response' in error)
  ) {
    return error.message;
  }
  return getApiErrorMessage(error, '音色复刻失败');
}

export function VoiceClonePanel({
  qwenKeyConfigured,
  onCloned,
}: VoiceClonePanelProps) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [cloning, setCloning] = useState(false);

  const cloneForm = useForm<CloneFormValues>({
    resolver: zodResolver(cloneSchema),
    defaultValues: { preferredName: '' },
  });

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ): void => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!AUDIO_EXTENSIONS.has(extension)) {
      setFileError('仅支持 WAV、MP3、M4A 格式');
      setAudioFile(null);
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setFileError('音频文件不能超过 10 MB');
      setAudioFile(null);
      return;
    }
    setFileError('');
    setAudioFile(file);
  };

  const handleClone: SubmitHandler<CloneFormValues> = async (values) => {
    if (!audioFile) {
      setFileError('请选择参考音频');
      return;
    }
    setCloning(true);
    try {
      const dataloom = await getDataloom();
      const { data, error } = await dataloom
        .storage
        .from(getDefaultBucketId())
        .uploadFile(audioFile);
      if (error || !data) {
        if (error) {
          logger.error('参考音频上传失败', error);
        }
        throw new Error(getUploadErrorMessage(error));
      }
      const result = await s2sApi.cloneVoice({
        preferredName: values.preferredName,
        bucketId: data.bucket_id,
        filePath: data.file_path,
        audioUrl: data.download_url,
      });
      cloneForm.reset({ preferredName: '' });
      setAudioFile(null);
      setFileError('');
      if (inputRef.current) {
        inputRef.current.value = '';
      }
      await queryClient.invalidateQueries({ queryKey: ['s2s', 'voices'] });
      onCloned(result.voice);
      toast.success(`音色「${result.voice.label}」复刻成功，保存配置后生效`);
    } catch (error) {
      logger.error('音色复刻失败', error);
      toast.error(getCloneErrorMessage(error));
    } finally {
      setCloning(false);
    }
  };

  return (
    <div className="rounded-md border border-border/70 bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-[12px] font-medium">音色复刻</div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            上传 10 至 20 秒清晰人声，复刻后可直接用于当前实时模型；请仅使用已获授权的本人声音。
          </p>
        </div>
        {!qwenKeyConfigured ? (
          <span className="text-[11px] text-status-warn">需先保存 Qwen 凭证</span>
        ) : null}
      </div>

      <Form {...cloneForm}>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <FormField
            control={cloneForm.control}
            name="preferredName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>音色标识</FormLabel>
                <FormControl>
                  <Input
                    placeholder="例如 xiaoxia"
                    maxLength={12}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div>
            <div className="text-[13px] font-medium">参考音频</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                ref={inputRef}
                type="file"
                accept=".wav,.mp3,.m4a,audio/wav,audio/mpeg,audio/mp4"
                className="hidden"
                onChange={handleFileChange}
                aria-label="选择参考音频"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => inputRef.current?.click()}
                disabled={cloning}
              >
                <Upload className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {audioFile ? '更换音频' : '选择音频'}
              </Button>
              <span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
                {audioFile ? audioFile.name : 'WAV / MP3 / M4A，≤10 MB'}
              </span>
            </div>
            {fileError ? (
              <div className="mt-1 text-[11px] text-status-live">{fileError}</div>
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            音色标识仅支持字母、数字、下划线，最多 12 个字符。
          </p>
          <Button
            type="button"
            onClick={() => {
              void cloneForm.handleSubmit(handleClone)();
            }}
            disabled={cloning || !qwenKeyConfigured}
          >
            {cloning ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <AudioLines className="mr-1.5 h-4 w-4" />
            )}
            {cloning ? '复刻中' : '开始复刻'}
          </Button>
        </div>
      </Form>
    </div>
  );
}
