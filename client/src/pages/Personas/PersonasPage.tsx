import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  BookUser,
  FileVideo,
  ImageOff,
  ImagePlus,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import { PersonaFormDialog } from '@client/src/components/s2s/persona-form-dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/src/components/ui/alert-dialog';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import {
  QWEN_SYSTEM_VOICES,
  S2S_REFERENCE_KIND_LABELS,
  type S2SActionLibrary,
  type S2SAvatar,
  type S2SPersona,
  type S2SReferenceAsset,
} from '@shared/api.interface';

const EMPTY_ACTION_LIBRARIES: S2SActionLibrary[] = [];
const EMPTY_REFERENCE_ASSETS: S2SReferenceAsset[] = [];

function PersonaAvatar({
  avatar,
  fallback,
}: {
  avatar: S2SAvatar | undefined;
  fallback: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md border border-border bg-muted">
      <div className="absolute inset-0 flex items-center justify-center text-[15px] font-medium text-muted-foreground">
        {fallback.slice(0, 1) || '?'}
      </div>
      {avatar?.coverUrl && !failed ? (
        <Image
          src={avatar.coverUrl}
          alt={`形象 ${avatar.name}`}
          width={160}
          sizes="56px"
          className="relative h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <ImageOff
          className="absolute bottom-1 right-1 h-3 w-3 text-muted-foreground/60"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function PersonaCard({
  persona,
  avatar,
  voiceLabel,
  actionLibraryMap,
  referenceAssetMap,
  onEdit,
  onDelete,
}: {
  persona: S2SPersona;
  avatar: S2SAvatar | undefined;
  voiceLabel: string;
  actionLibraryMap: Map<string, S2SActionLibrary>;
  referenceAssetMap: Map<string, S2SReferenceAsset>;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const actionLibraryRules = persona.actionLibraryRules ?? [];
  const referenceImageRules = persona.referenceImageRules ?? [];
  const idleMotions = persona.idleMotions ?? [];

  return (
    <article className="panel flex min-h-[220px] flex-col rounded-lg p-4">
      <div className="flex items-start gap-3">
        <PersonaAvatar avatar={avatar} fallback={persona.avatarLabel} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[14px] font-medium">{persona.name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className="max-w-full truncate text-[10px]">
              {persona.avatarLabel || '未命名形象'}
            </Badge>
            <Badge variant="secondary" className="max-w-full truncate text-[10px]">
              {voiceLabel}
            </Badge>
            {persona.minimaxVoiceId ? (
              <Badge
                variant="outline"
                className="max-w-full truncate text-[10px] text-muted-foreground"
              >
                {`MiniMax · ${persona.minimaxVoiceId}`}
              </Badge>
            ) : null}
          </div>
        </div>
      </div>

      <p className="mt-3 line-clamp-4 flex-1 whitespace-pre-wrap text-[12px] leading-relaxed text-muted-foreground">
        {persona.persona}
      </p>

      {persona.intentActionEnabled ? (
        <div className="mt-2 flex items-start gap-1.5 text-[11px] text-muted-foreground">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">
            动作 FC · {persona.intentActionDescription || '未填写描述'}
          </span>
        </div>
      ) : null}

      {idleMotions.length > 0 ? (
        <div className="mt-2 flex items-start gap-1.5 text-[11px] text-muted-foreground">
          <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">
            空闲动作 · {idleMotions.length} 条 · {idleMotions[0]}
          </span>
        </div>
      ) : null}

      {persona.offlineVideos.length > 0 ? (
        <div className="mt-2 space-y-1.5">
          {persona.offlineVideos.slice(0, 2).map((video, index) => (
            <div key={`${video.filePath}-${index}`} className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <FileVideo className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  触发视频 {index + 1} · {video.fileName}
                </span>
              </div>
              <p className="line-clamp-2 text-[11px] text-muted-foreground">
                触发条件：{video.triggerCondition}
              </p>
            </div>
          ))}
          {persona.offlineVideos.length > 2 ? (
            <p className="text-[10px] text-muted-foreground">
              另有 {persona.offlineVideos.length - 2} 条触发规则
            </p>
          ) : null}
        </div>
      ) : null}

      {actionLibraryRules.length > 0 ? (
        <div className="mt-2 space-y-1.5">
          {actionLibraryRules.slice(0, 2).map((rule, index) => {
            const library = actionLibraryMap.get(rule.actionLibraryId);
            return (
              <div key={`${rule.actionLibraryId}-${index}`} className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    动作库规则 {index + 1} · {library?.name ?? '已删除的动作库'}
                  </span>
                </div>
                <p className="line-clamp-2 text-[11px] text-muted-foreground">
                  触发条件：{rule.triggerCondition}
                </p>
              </div>
            );
          })}
          {actionLibraryRules.length > 2 ? (
            <p className="text-[10px] text-muted-foreground">
              另有 {actionLibraryRules.length - 2} 条动作库规则
            </p>
          ) : null}
        </div>
      ) : null}

      {referenceImageRules.length > 0 ? (
        <div className="mt-2 space-y-1.5">
          {referenceImageRules.slice(0, 2).map((rule, index) => {
            const assets = (rule.referenceImageIds ?? [])
              .map((id) => referenceAssetMap.get(id))
              .filter((asset): asset is S2SReferenceAsset => Boolean(asset));
            const kindLabel = S2S_REFERENCE_KIND_LABELS[rule.kind] ?? '参考图';
            const missingCount =
              (rule.referenceImageIds ?? []).length - assets.length;
            const summary =
              assets.length === 0
                ? `${kindLabel}已删除`
                : assets.length === 1
                  ? `${kindLabel} · ${assets[0].fileName}`
                  : `${kindLabel} · ${assets[0].fileName} 等 ${assets.length} 张`;
            return (
              <div key={`${rule.kind}-${index}`} className="space-y-0.5">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ImagePlus
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    参考图 {index + 1} · {summary}
                    {missingCount > 0 && assets.length > 0
                      ? `（${missingCount} 张已删除）`
                      : ''}
                  </span>
                </div>
                <p className="line-clamp-2 text-[11px] text-muted-foreground">
                  触发条件：{rule.triggerCondition}
                </p>
              </div>
            );
          })}
          {referenceImageRules.length > 2 ? (
            <p className="text-[10px] text-muted-foreground">
              另有 {referenceImageRules.length - 2} 条参考图规则
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-end gap-1 border-t border-border/70 pt-3">
        <Button variant="ghost" size="sm" onClick={onEdit}>
          <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          编辑
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-status-live hover:text-status-live"
          onClick={onDelete}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          删除
        </Button>
      </div>
    </article>
  );
}

const PersonasPage = () => {
  const queryClient = useQueryClient();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<S2SPersona | null>(null);
  const [deleting, setDeleting] = useState<S2SPersona | null>(null);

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
  const voicesQuery = useQuery({
    queryKey: ['s2s', 'voices'],
    queryFn: s2sApi.listVoices,
    retry: false,
    staleTime: 15000,
  });
  const actionLibrariesQuery = useQuery({
    queryKey: ['s2s', 'action-libraries'],
    queryFn: s2sApi.listActionLibraries,
    retry: false,
  });
  const referenceAssetsQuery = useQuery({
    queryKey: ['s2s', 'reference-images'],
    queryFn: s2sApi.listReferenceAssets,
    retry: false,
  });

  const personas = personasQuery.data?.items ?? [];
  const avatars = avatarsQuery.data?.items ?? [];
  const voices = voicesQuery.data?.items ?? [];
  const actionLibraries =
    actionLibrariesQuery.data?.items ?? EMPTY_ACTION_LIBRARIES;
  const referenceAssets =
    referenceAssetsQuery.data?.items ?? EMPTY_REFERENCE_ASSETS;

  const avatarMap = useMemo(
    () => new Map(avatars.map((avatar) => [avatar.id, avatar])),
    [avatars],
  );
  const voiceMap = useMemo(() => {
    const map = new Map<string, string>();
    QWEN_SYSTEM_VOICES.forEach((voice) => map.set(voice.id, voice.label));
    voices.forEach((voice) => map.set(voice.id, voice.label));
    return map;
  }, [voices]);
  const actionLibraryMap = useMemo(
    () => new Map(actionLibraries.map((library) => [library.id, library])),
    [actionLibraries],
  );
  const referenceAssetMap = useMemo(
    () => new Map(referenceAssets.map((asset) => [asset.id, asset])),
    [referenceAssets],
  );

  const deleteMutation = useMutation({
    mutationFn: (id: string) => s2sApi.deletePersona(id),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['s2s', 'personas'] });
      toast.success('人设已删除');
      setDeleting(null);
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '删除人设失败'));
    },
  });

  const openCreate = (): void => {
    setEditing(null);
    setEditorOpen(true);
  };

  const openEdit = (persona: S2SPersona): void => {
    setEditing(persona);
    setEditorOpen(true);
  };

  const handleEditorOpenChange = (open: boolean): void => {
    setEditorOpen(open);
    if (!open) {
      setEditing(null);
    }
  };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1180px] flex-col gap-5 px-4 py-6 lg:px-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-[24px] font-semibold">人设库</h1>
            <Badge variant="outline" className="tnum text-[10px]">
              {personas.length}
            </Badge>
          </div>
          <p className="mt-1 max-w-[720px] text-[13px] text-muted-foreground">
            每条人设保存形象、人设文本、音色、空闲状态动作库，以及可选的意图动作 function call、离线视频、动作库与参考图触发条件。体验台选择人设后，本场覆盖这些配置，模型、温度等其余参数继续使用全局配置。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="刷新人设库"
            onClick={() => void personasQuery.refetch()}
            disabled={personasQuery.isFetching}
          >
            <RefreshCw
              className={
                personasQuery.isFetching ? 'h-4 w-4 animate-spin' : 'h-4 w-4'
              }
              aria-hidden="true"
            />
          </Button>
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            新建人设
          </Button>
        </div>
      </header>

      {avatarsQuery.isError ? (
        <div className="flex items-start gap-2 rounded-md border border-status-live/40 bg-status-live/10 px-3 py-2 text-[12px] text-status-live">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>形象库读取失败，请先在全局配置保存并验证 Vidu API Key。</span>
        </div>
      ) : null}

      {personasQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="panel rounded-lg p-4">
              <div className="flex gap-3">
                <Skeleton className="h-14 w-14 rounded-md" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
              <Skeleton className="mt-4 h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-4/5" />
              <Skeleton className="mt-4 h-8 w-full" />
            </div>
          ))}
        </div>
      ) : personasQuery.isError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border px-6 py-16 text-center">
          <AlertCircle className="h-8 w-8 text-status-live" aria-hidden="true" />
          <div className="text-[14px] font-medium">读取人设库失败</div>
          <p className="text-[12px] text-muted-foreground">
            {getApiErrorMessage(personasQuery.error, '请稍后重试')}
          </p>
          <Button variant="outline" onClick={() => void personasQuery.refetch()}>
            <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
            重新读取
          </Button>
        </div>
      ) : personas.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border px-6 py-20 text-center">
          <BookUser className="h-9 w-9 text-muted-foreground" aria-hidden="true" />
          <div className="text-[15px] font-medium">还没有人设</div>
          <p className="max-w-[420px] text-[12px] leading-relaxed text-muted-foreground">
            创建第一条人设，为它选择形象、填写人设文本并选择音色。之后在体验台直接选择它开始对话。
          </p>
          <Button onClick={openCreate}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            新建人设
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {personas.map((persona) => (
            <PersonaCard
              key={persona.id}
              persona={persona}
              avatar={avatarMap.get(persona.avatarId)}
              voiceLabel={voiceMap.get(persona.voice) ?? persona.voice}
              actionLibraryMap={actionLibraryMap}
              referenceAssetMap={referenceAssetMap}
              onEdit={() => openEdit(persona)}
              onDelete={() => setDeleting(persona)}
            />
          ))}
        </div>
      )}

      <PersonaFormDialog
        open={editorOpen}
        persona={editing}
        avatars={avatars}
        voices={voices}
        avatarsLoading={avatarsQuery.isFetching}
        avatarsError={avatarsQuery.isError}
        voicesLoading={voicesQuery.isFetching}
        voicesError={voicesQuery.isError}
        actionLibraries={actionLibraries}
        actionLibrariesLoading={actionLibrariesQuery.isFetching}
        actionLibrariesError={actionLibrariesQuery.isError}
        referenceAssets={referenceAssets}
        referenceAssetsLoading={referenceAssetsQuery.isFetching}
        referenceAssetsError={referenceAssetsQuery.isError}
        onOpenChange={handleEditorOpenChange}
      />

      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除人设</AlertDialogTitle>
            <AlertDialogDescription>
              将删除「{deleting?.name ?? ''}」。已开始或已结束的会话记录不会被删除。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-status-live text-white hover:bg-status-live/90"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleting) {
                  deleteMutation.mutate(deleting.id);
                }
              }}
            >
              {deleteMutation.isPending ? '删除中…' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PersonasPage;
