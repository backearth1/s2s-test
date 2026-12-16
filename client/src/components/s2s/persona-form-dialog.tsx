import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Loader2, Save } from 'lucide-react';
import { useEffect } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { toast } from 'sonner';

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
  const form = useForm<PersonaFormValues>({
    resolver: zodResolver(personaSchema),
    defaultValues: toPersonaFormValues(null),
  });

  useEffect(() => {
    if (open) {
      form.reset(toPersonaFormValues(persona));
    }
  }, [form, open, persona]);

  const saveMutation = useMutation({
    mutationFn: async (values: PersonaFormValues) => {
      const payload: CreateS2SPersonaRequest = {
        name: values.name,
        avatarId: values.avatarId,
        avatarLabel: values.avatarLabel,
        voice: values.voice,
        persona: values.persona,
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
      toast.error(getApiErrorMessage(error, '保存人设失败'));
    },
  });

  const onSubmit: SubmitHandler<PersonaFormValues> = (values) => {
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
            形象、人设文本和音色跟随这条人设；模型、动作、温度等其余参数继续使用全局配置。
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
