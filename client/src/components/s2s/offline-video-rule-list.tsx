import { FileVideo, Plus, Trash2, Upload, X } from 'lucide-react';
import { useRef } from 'react';
import {
  useFieldArray,
  useFormState,
  type UseFormReturn,
} from 'react-hook-form';

import { Button } from '@client/src/components/ui/button';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Textarea } from '@client/src/components/ui/textarea';
import {
  createVideoLocalId,
  type PersonaFormValues,
} from '@client/src/features/s2s/persona-schema';

interface OfflineVideoRuleListProps {
  form: UseFormReturn<PersonaFormValues>;
  pendingFiles: Record<string, File>;
  videoErrors: Record<string, string>;
  disabled: boolean;
  onSelectFile: (
    localId: string,
    event: React.ChangeEvent<HTMLInputElement>,
  ) => void;
  onRemoveVideo: (localId: string) => void;
  onRemoveRow: (localId: string) => void;
}

export function OfflineVideoRuleList({
  form,
  pendingFiles,
  videoErrors,
  disabled,
  onSelectFile,
  onRemoveVideo,
  onRemoveRow,
}: OfflineVideoRuleListProps) {
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'offlineVideos',
  });
  const videos = form.watch('offlineVideos');
  const { errors } = useFormState({ control: form.control, name: 'offlineVideos' });

  const handleAdd = (): void => {
    append({
      localId: createVideoLocalId(),
      triggerCondition: '',
      bucketId: '',
      filePath: '',
      fileName: '',
    });
  };

  const handleRemoveRow = (index: number, localId: string): void => {
    remove(index);
    onRemoveRow(localId);
  };

  return (
    <div className="space-y-3 rounded-md border border-border/70 bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-[12px] font-medium">离线视频播放</div>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
            可配置多组「触发条件 + 离线视频」。用户问题命中任意一条时，Qwen
            会调用 play_offline_video，Vidu 直播画面切换为对应视频播放。
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAdd}
          disabled={disabled}
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          添加触发视频
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-md border border-dashed border-border/70 px-3 py-4 text-center text-[11px] text-muted-foreground">
          还没有离线视频触发规则，点击右上角「添加触发视频」新增。
        </p>
      ) : null}

      {fields.map((field, index) => {
        const value = videos[index];
        const localId = field.localId;
        const pendingFile = pendingFiles[localId];
        const error = videoErrors[localId];
        const fileFieldError = errors.offlineVideos?.[index]?.fileName?.message;

        return (
          <div
            key={field.id}
            className="space-y-3 rounded-md border border-border/70 bg-background/50 p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-medium text-muted-foreground">
                触发视频 {index + 1}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label={`删除触发视频 ${index + 1}`}
                onClick={() => handleRemoveRow(index, localId)}
                disabled={disabled}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>

            <FormField
              control={form.control}
              name={`offlineVideos.${index}.triggerCondition`}
              render={({ field: triggerField }) => (
                <FormItem>
                  <FormLabel>
                    触发条件
                    <span
                      aria-hidden="true"
                      className="ml-0.5 text-destructive"
                    >
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      {...triggerField}
                      rows={2}
                      maxLength={1000}
                      placeholder="例如：当用户说“跳个舞”时"
                      className="min-h-[64px] resize-y"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div>
              <div className="text-[12px] font-medium">
                离线视频
                <span aria-hidden="true" className="ml-0.5 text-destructive">
                  *
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  ref={(node) => {
                    inputRefs.current[localId] = node;
                  }}
                  type="file"
                  accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  onChange={(event) => onSelectFile(localId, event)}
                  aria-label={`选择触发视频 ${index + 1} 的离线视频`}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => inputRefs.current[localId]?.click()}
                  disabled={disabled}
                >
                  <Upload className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {value?.fileName ? '更换视频' : '上传视频'}
                </Button>
                {value?.fileName ? (
                  <>
                    <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                      <FileVideo
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{value.fileName}</span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0"
                      aria-label={`移除触发视频 ${index + 1} 的视频`}
                      onClick={() => onRemoveVideo(localId)}
                      disabled={disabled}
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
              {pendingFile ? (
                <div className="mt-1 text-[10px] text-muted-foreground">
                  待保存上传 · {(pendingFile.size / 1024 / 1024).toFixed(1)} MB
                </div>
              ) : null}
              {error ? (
                <div className="mt-1 text-[11px] text-status-live">
                  {error}
                </div>
              ) : null}
              {fileFieldError ? (
                <div className="mt-1 text-[11px] text-status-live">
                  {fileFieldError}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
