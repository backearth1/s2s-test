import { getDataloom } from '@lark-apaas/client-toolkit/dataloom';
import { logger } from '@lark-apaas/client-toolkit/logger';
import { getDefaultBucketId } from '@lark-apaas/client-toolkit/tools/storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import { ActionEditorDialog } from '@client/src/components/action-test/action-editor-dialog';
import { ActionImportDialog } from '@client/src/components/action-test/action-import-dialog';
import { ActionLibraryManager } from '@client/src/components/action-test/action-library-manager';
import { ActionTestConsole } from '@client/src/components/action-test/action-test-console';
import { ActionTestStage } from '@client/src/components/action-test/action-test-stage';
import { LibraryCreateDialog } from '@client/src/components/action-test/library-create-dialog';
import { ReferenceImagesDialog } from '@client/src/components/s2s/reference-images-dialog';
import {
  referenceKindSummary,
  referenceSetKey,
  S2S_REFERENCE_DEFAULT_USER_TEXT,
} from '@client/src/features/s2s/reference-images';
import type {
  S2SReferenceImage,
  S2SReferenceKind,
} from '@client/src/features/s2s/types';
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
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useActionTestSession } from '@client/src/hooks/use-action-test-session';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import {
  S2S_ACTION_EVALUATION_LABELS,
  type S2SAction,
  type S2SActionEvaluation,
  type S2SActionLibrary,
  type S2SActionLibraryListResponse,
  type S2SActionListResponse,
  type S2SAvatar,
  type S2SReferenceAsset,
  type S2SViduModel,
} from '@shared/api.interface';

const EMPTY_LIBRARIES: S2SActionLibrary[] = [];
const EMPTY_ACTIONS: S2SAction[] = [];
const EMPTY_REFERENCE_ASSETS: S2SReferenceAsset[] = [];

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
  return '参考图上传失败';
}

type DeleteTarget =
  | { kind: 'library'; library: S2SActionLibrary }
  | { kind: 'action'; libraryId: string; action: S2SAction };

interface SaveActionVariables {
  libraryId: string;
  actionId?: string;
  content: string;
}

interface ImportActionsVariables {
  libraryId: string;
  items: string[];
}

interface EvaluateActionVariables {
  libraryId: string;
  actionId: string;
  evaluation: S2SActionEvaluation | null;
}

const ActionTestPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    videoRef,
    view,
    start,
    stop,
    setQueue,
    setIntervalMs,
    setAutoDispatch,
    dispatchNext,
    dispatchAction,
    dispatchCustomAction,
    applyReferenceImages,
  } = useActionTestSession();

  const [selectedLibraryId, setSelectedLibraryId] = useState('');
  const [selectedAvatarId, setSelectedAvatarId] = useState('');
  const [viduModel, setViduModel] = useState<S2SViduModel>('vidu-s2');
  const [intervalInput, setIntervalInput] = useState('5');
  const [references, setReferences] = useState<S2SReferenceImage[]>([]);
  const [referenceDialogOpen, setReferenceDialogOpen] = useState(false);
  const [dispatchedReferenceKey, setDispatchedReferenceKey] = useState('');
  const [referenceClearing, setReferenceClearing] = useState(false);
  const [libraryDialogOpen, setLibraryDialogOpen] = useState(false);
  const [renamingLibrary, setRenamingLibrary] = useState<S2SActionLibrary | null>(
    null,
  );
  const [actionEditorOpen, setActionEditorOpen] = useState(false);
  const [editingAction, setEditingAction] = useState<S2SAction | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const configQuery = useQuery({
    queryKey: ['s2s', 'config'],
    queryFn: s2sApi.getConfig,
    retry: false,
  });
  const avatarsQuery = useQuery({
    queryKey: ['s2s', 'avatars'],
    queryFn: s2sApi.listAvatars,
    retry: false,
  });
  const librariesQuery = useQuery({
    queryKey: ['s2s', 'action-libraries'],
    queryFn: s2sApi.listActionLibraries,
    retry: false,
  });
  const referenceAssetsQuery = useQuery({
    queryKey: ['s2s', 'reference-images'],
    queryFn: s2sApi.listReferenceAssets,
    retry: false,
  });
  const actionsQuery = useQuery({
    queryKey: ['s2s', 'action-libraries', selectedLibraryId, 'actions'],
    queryFn: () => s2sApi.listActions(selectedLibraryId),
    enabled:
      Boolean(selectedLibraryId) &&
      !librariesQuery.isFetching &&
      (librariesQuery.data?.items ?? []).some(
        (item) => item.id === selectedLibraryId,
      ),
    retry: false,
  });

  const config = configQuery.data;
  const libraries = librariesQuery.data?.items ?? EMPTY_LIBRARIES;
  const referenceAssets =
    referenceAssetsQuery.data?.items ?? EMPTY_REFERENCE_ASSETS;
  const selectedLibrary =
    libraries.find((item) => item.id === selectedLibraryId) ?? null;
  const actions = actionsQuery.data?.items ?? EMPTY_ACTIONS;

  const avatarOptions = useMemo<S2SAvatar[]>(() => {
    const items = avatarsQuery.data?.items ?? [];
    if (
      config?.avatarId &&
      !items.some((item) => item.id === config.avatarId)
    ) {
      return [
        {
          id: config.avatarId,
          name: config.avatarLabel || config.avatarId,
          coverUrl: '',
          status: '',
        },
        ...items,
      ];
    }
    return items;
  }, [avatarsQuery.data, config]);

  useEffect(() => {
    if (librariesQuery.isFetching || librariesQuery.isError) {
      return;
    }
    const items = librariesQuery.data?.items;
    if (!items) {
      return;
    }
    if (
      !selectedLibraryId ||
      !items.some((item) => item.id === selectedLibraryId)
    ) {
      setSelectedLibraryId(items[0]?.id ?? '');
    }
  }, [
    librariesQuery.data,
    librariesQuery.isError,
    librariesQuery.isFetching,
    selectedLibraryId,
  ]);

  useEffect(() => {
    if (selectedAvatarId) {
      return;
    }
    const preferred = config?.avatarId || avatarOptions[0]?.id || '';
    if (preferred) {
      setSelectedAvatarId(preferred);
    }
  }, [avatarOptions, config, selectedAvatarId]);

  useEffect(() => {
    setQueue(actions);
  }, [actions, setQueue]);

  const parsedInterval =
    intervalInput.trim() === '' ? 5 : Number(intervalInput);
  const intervalSec = Number.isFinite(parsedInterval)
    ? Math.min(120, Math.max(1, Math.round(parsedInterval)))
    : 5;

  const isLive = view.phase === 'live';
  const referencesKey = referenceSetKey(references);
  const referenceDirty = referencesKey !== dispatchedReferenceKey;
  const referenceApplied = dispatchedReferenceKey !== '';

  useEffect(() => {
    if (!isLive) {
      setDispatchedReferenceKey('');
      setReferenceClearing(false);
    }
  }, [isLive]);

  const createLibraryMutation = useMutation({
    mutationFn: (name: string) => s2sApi.createActionLibrary({ name }),
    retry: false,
    onSuccess: (library) => {
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries'],
        exact: true,
      });
      setSelectedLibraryId(library.id);
      setLibraryDialogOpen(false);
      toast.success('动作库已创建');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '创建动作库失败'));
    },
  });

  const renameLibraryMutation = useMutation({
    mutationFn: ({ library, name }: { library: S2SActionLibrary; name: string }) =>
      s2sApi.updateActionLibrary(library.id, { name }),
    retry: false,
    onSuccess: (updatedLibrary) => {
      queryClient.setQueryData<S2SActionLibraryListResponse>(
        ['s2s', 'action-libraries'],
        (current) =>
          current
            ? {
                items: current.items.map((item) =>
                  item.id === updatedLibrary.id ? updatedLibrary : item,
                ),
              }
            : current,
      );
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries'],
        exact: true,
      });
      setRenamingLibrary(null);
      toast.success('动作库已重命名');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '重命名动作库失败'));
    },
  });

  const deleteLibraryMutation = useMutation({
    mutationFn: (library: S2SActionLibrary) =>
      s2sApi.deleteActionLibrary(library.id),
    retry: false,
    onSuccess: (_, library) => {
      setSelectedLibraryId((current) =>
        current === library.id ? '' : current,
      );
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries'],
        exact: true,
      });
      setDeleteTarget(null);
      toast.success('动作库已删除');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '删除动作库失败'));
    },
  });

  const saveActionMutation = useMutation({
    mutationFn: (variables: SaveActionVariables) => {
      if (variables.actionId) {
        return s2sApi.updateAction(
          variables.libraryId,
          variables.actionId,
          { content: variables.content },
        );
      }
      return s2sApi.createAction(variables.libraryId, {
        content: variables.content,
      });
    },
    retry: false,
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries', variables.libraryId, 'actions'],
        exact: true,
      });
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries'],
        exact: true,
      });
      setActionEditorOpen(false);
      setEditingAction(null);
      toast.success(variables.actionId ? '动作已保存' : '动作已添加');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '保存动作失败'));
    },
  });

  const deleteActionMutation = useMutation({
    mutationFn: (variables: { libraryId: string; action: S2SAction }) =>
      s2sApi.deleteAction(variables.libraryId, variables.action.id),
    retry: false,
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries', variables.libraryId, 'actions'],
        exact: true,
      });
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries'],
        exact: true,
      });
      setDeleteTarget(null);
      toast.success('动作已删除');
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '删除动作失败'));
    },
  });

  const importMutation = useMutation({
    mutationFn: (variables: ImportActionsVariables) =>
      s2sApi.importActions(variables.libraryId, { items: variables.items }),
    retry: false,
    onSuccess: (result, variables) => {
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries', variables.libraryId, 'actions'],
        exact: true,
      });
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'action-libraries'],
        exact: true,
      });
      setImportDialogOpen(false);
      toast.success(
        result.skipped > 0
          ? `已导入 ${result.imported} 条，跳过 ${result.skipped} 条`
          : `已导入 ${result.imported} 条`,
      );
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '导入动作失败'));
    },
  });

  const evaluateActionMutation = useMutation({
    mutationFn: (variables: EvaluateActionVariables) =>
      s2sApi.updateActionEvaluation(
        variables.libraryId,
        variables.actionId,
        { evaluation: variables.evaluation },
      ),
    retry: false,
    onSuccess: (updated, variables) => {
      queryClient.setQueryData<S2SActionListResponse>(
        ['s2s', 'action-libraries', variables.libraryId, 'actions'],
        (current) => {
          if (!current) {
            return current;
          }
          return {
            items: current.items.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          };
        },
      );
      toast.success(
        updated.evaluation
          ? `已标记为「${S2S_ACTION_EVALUATION_LABELS[updated.evaluation]}」`
          : '已取消动作标签',
      );
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '保存动作标签失败'));
    },
  });

  const handleEvaluateAction = (
    action: S2SAction,
    evaluation: S2SActionEvaluation | null,
  ): void => {
    if (!selectedLibraryId) {
      return;
    }
    evaluateActionMutation.mutate({
      libraryId: selectedLibraryId,
      actionId: action.id,
      evaluation,
    });
  };

  const openCreateAction = (): void => {
    setEditingAction(null);
    setActionEditorOpen(true);
  };

  const openEditAction = (action: S2SAction): void => {
    setEditingAction(action);
    setActionEditorOpen(true);
  };

  const handleStart = async (): Promise<void> => {
    if (!config) {
      return;
    }
    if (!config.ready.vidu) {
      toast.error('请先在全局配置填写 Vidu API Key');
      navigate('/settings');
      return;
    }
    if (!selectedLibrary) {
      toast.error('请先新建动作库');
      return;
    }
    if (actions.length === 0) {
      toast.error('当前动作库还没有动作，请先添加或导入');
      return;
    }
    if (!selectedAvatarId) {
      toast.error('请先选择形象 ID');
      return;
    }
    try {
      await start({
        avatarId: selectedAvatarId,
        viduModel,
        queue: actions,
        intervalMs: intervalSec * 1000,
        autoDispatch: false,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Avatar Live 启动失败');
    }
  };

  const handleStop = async (): Promise<void> => {
    try {
      await stop();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '挂断失败');
    }
  };

  const handleIntervalChange = (value: string): void => {
    setIntervalInput(value);
    const parsed = Number(value);
    if (
      value.trim() !== '' &&
      Number.isFinite(parsed) &&
      parsed >= 1 &&
      parsed <= 120
    ) {
      if (isLive) {
        setIntervalMs(Math.round(parsed) * 1000);
      }
    }
  };

  const handleIntervalBlur = (): void => {
    setIntervalInput(String(intervalSec));
  };

  const handleManualDispatch = (): void => {
    if (view.referenceBusy) {
      toast.error('参考图处理中，请稍后再下发动作');
      return;
    }
    const sent = dispatchNext('manual');
    if (!sent) {
      toast.error('动作未下发：Avatar Live 尚未就绪或动作库为空');
    }
  };

  const handleDispatchAction = (action: S2SAction): void => {
    if (view.referenceBusy) {
      toast.error('参考图处理中，请稍后再下发动作');
      return;
    }
    const sent = dispatchAction(action.id, 'manual');
    if (!sent) {
      toast.error('动作未下发：Avatar Live 尚未就绪或该动作已不存在');
    }
  };

  const handleCustomAction = (content: string): boolean => {
    const trimmed = content.trim();
    if (!trimmed) {
      toast.error('请输入动作命令');
      return false;
    }
    if (!isLive) {
      toast.error('请先开启 Avatar Live 再下发动作');
      return false;
    }
    if (view.referenceBusy) {
      toast.error('参考图处理中，请稍后再下发动作');
      return false;
    }
    const sent = dispatchCustomAction(trimmed, 'manual');
    if (!sent) {
      toast.error('动作未下发：Avatar Live 尚未就绪');
      return false;
    }
    return true;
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
      toast.error('请先开启 Avatar Live 再下发参考图');
      return;
    }
    if (view.referenceBusy || referenceClearing) {
      return;
    }
    const images = references;
    const ok = await applyReferenceImages(images);
    if (!ok) {
      toast.error('参考图未生效');
      return;
    }
    setDispatchedReferenceKey(referenceSetKey(images));
    toast.success(images.length > 0 ? '参考图已下发' : '参考图已清空');
  };

  const handleClearReferences = async (): Promise<void> => {
    if (!isLive) {
      toast.error('请先开启 Avatar Live 再清除参考图');
      return;
    }
    if (view.referenceBusy || referenceClearing) {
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

  const uploadReferenceToGallery = async (
    kind: S2SReferenceKind,
    file: File,
  ): Promise<S2SReferenceAsset> => {
    const dataloom = await getDataloom();
    const { data, error } = await dataloom.storage
      .from(getDefaultBucketId())
      .uploadFile(file);
    if (error || !data) {
      if (error) {
        logger.error('参考图上传失败', error);
      }
      throw new Error(getUploadErrorMessage(error));
    }
    const asset = await s2sApi.createReferenceAsset({
      kind,
      fileName: file.name,
      bucketId: data.bucket_id,
      filePath: data.file_path,
      sizeBytes: file.size,
      userText: S2S_REFERENCE_DEFAULT_USER_TEXT[kind],
    });
    void queryClient.invalidateQueries({
      queryKey: ['s2s', 'reference-images'],
    });
    return asset;
  };

  const handleDeleteGalleryAsset = async (id: string): Promise<void> => {
    try {
      await s2sApi.deleteReferenceAsset(id);
      setReferences((prev) => prev.filter((item) => item.imageId !== id));
      void queryClient.invalidateQueries({
        queryKey: ['s2s', 'reference-images'],
      });
      toast.success('已从参考图图集删除');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '删除参考图失败'));
      throw error;
    }
  };

  const handleConfirmDelete = (): void => {
    if (!deleteTarget) {
      return;
    }
    if (deleteTarget.kind === 'library') {
      deleteLibraryMutation.mutate(deleteTarget.library);
    } else {
      deleteActionMutation.mutate({
        libraryId: deleteTarget.libraryId,
        action: deleteTarget.action,
      });
    }
  };

  if (configQuery.isLoading) {
    return (
      <div className="flex min-h-full flex-col lg:h-dvh lg:min-h-0 lg:flex-row">
        <Skeleton className="h-[62dvh] w-full rounded-none lg:h-full lg:w-[420px]" />
        <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:p-5">
          <Skeleton className="h-40 rounded-lg" />
          <div className="grid min-h-[320px] flex-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
            <Skeleton className="h-[420px] rounded-lg lg:h-full" />
            <Skeleton className="h-[240px] rounded-lg lg:h-full" />
          </div>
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

  const deleting =
    deleteLibraryMutation.isPending || deleteActionMutation.isPending;

  return (
    <div className="flex min-h-full flex-col lg:h-dvh lg:min-h-0 lg:flex-row">
      <div className="flex h-[62dvh] w-full shrink-0 justify-center lg:h-full lg:w-auto">
        <ActionTestStage videoRef={videoRef} view={view} />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:overflow-y-auto lg:p-5">
        {!config.ready.vidu ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-md border border-status-warn/40 bg-status-warn/10 px-3 py-2 text-[12px] text-status-warn">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              Vidu 未配置，动作库可以正常维护，Avatar Live 暂不可开启。
            </span>
            <Button variant="outline" size="sm" asChild>
              <Link to="/settings">去配置</Link>
            </Button>
          </div>
        ) : null}

        <ActionTestConsole
          view={view}
          avatars={avatarOptions}
          selectedAvatarId={selectedAvatarId}
          avatarsLoading={avatarsQuery.isLoading}
          avatarsError={avatarsQuery.isError}
          configReady={config.ready.vidu}
          intervalInput={intervalInput}
          libraryName={selectedLibrary?.name ?? ''}
          actionCount={actions.length}
          referenceCount={references.length}
          referenceSummary={referenceKindSummary(references)}
          referenceDirty={referenceDirty}
          referenceApplied={referenceApplied}
          referenceClearing={referenceClearing}
          onDispatchReferences={() => void handleDispatchReferences()}
          onClearReferences={() => void handleClearReferences()}
          onCustomAction={handleCustomAction}
          onSelectAvatar={setSelectedAvatarId}
          onRefreshAvatars={() => void avatarsQuery.refetch()}
          onIntervalChange={handleIntervalChange}
          onIntervalBlur={handleIntervalBlur}
          onStart={() => void handleStart()}
          onStop={() => void handleStop()}
          onToggleAuto={() => setAutoDispatch(!view.autoDispatch)}
          onManualDispatch={handleManualDispatch}
          onOpenReferences={() => setReferenceDialogOpen(true)}
          viduModel={viduModel}
          onViduModelChange={setViduModel}
          libraryPanel={
            <ActionLibraryManager
              libraries={libraries}
              selectedLibraryId={selectedLibraryId}
              librariesLoading={librariesQuery.isLoading}
              librariesError={librariesQuery.isError}
              actions={actions}
              actionsLoading={
                actionsQuery.isLoading && Boolean(selectedLibraryId)
              }
              actionsError={actionsQuery.isError}
              activeActionId={view.currentActionId}
              pinActiveAction={isLive}
              canDispatch={isLive && !view.referenceBusy}
              onDispatchAction={handleDispatchAction}
              evaluatingActionId={
                evaluateActionMutation.isPending
                  ? (evaluateActionMutation.variables?.actionId ?? '')
                  : ''
              }
              onSelectLibrary={setSelectedLibraryId}
              onRefreshLibraries={() => void librariesQuery.refetch()}
              onCreateLibrary={() => setLibraryDialogOpen(true)}
              onRenameLibrary={setRenamingLibrary}
              onDeleteLibrary={(library) =>
                setDeleteTarget({ kind: 'library', library })
              }
              onRefreshActions={() => void actionsQuery.refetch()}
              onAddAction={openCreateAction}
              onImportActions={() => setImportDialogOpen(true)}
              onEditAction={openEditAction}
              onDeleteAction={(action) =>
                setDeleteTarget({
                  kind: 'action',
                  libraryId: selectedLibraryId,
                  action,
                })
              }
              onEvaluateAction={handleEvaluateAction}
            />
          }
        />
      </div>

      <ReferenceImagesDialog
        open={referenceDialogOpen}
        value={references}
        onOpenChange={setReferenceDialogOpen}
        onSave={handleSaveReferences}
        galleryItems={referenceAssets}
        galleryLoading={referenceAssetsQuery.isLoading}
        galleryError={referenceAssetsQuery.isError}
        onRefreshGallery={() => void referenceAssetsQuery.refetch()}
        onUploadToGallery={uploadReferenceToGallery}
        onDeleteGalleryAsset={handleDeleteGalleryAsset}
      />

      <LibraryCreateDialog
        open={libraryDialogOpen}
        pending={createLibraryMutation.isPending}
        onOpenChange={setLibraryDialogOpen}
        onSubmit={(name) => createLibraryMutation.mutate(name)}
      />

      <LibraryCreateDialog
        open={Boolean(renamingLibrary)}
        mode="rename"
        initialName={renamingLibrary?.name ?? ''}
        pending={renameLibraryMutation.isPending}
        onOpenChange={(open) => {
          if (!open && !renameLibraryMutation.isPending) {
            setRenamingLibrary(null);
          }
        }}
        onSubmit={(name) => {
          if (renamingLibrary) {
            renameLibraryMutation.mutate({ library: renamingLibrary, name });
          }
        }}
      />

      <ActionEditorDialog
        open={actionEditorOpen}
        mode={editingAction ? 'edit' : 'create'}
        initialContent={editingAction?.content ?? ''}
        pending={saveActionMutation.isPending}
        onOpenChange={(open) => {
          setActionEditorOpen(open);
          if (!open) {
            setEditingAction(null);
          }
        }}
        onSubmit={(content) => {
          if (!selectedLibraryId) {
            return;
          }
          saveActionMutation.mutate({
            libraryId: selectedLibraryId,
            actionId: editingAction?.id,
            content,
          });
        }}
      />

      <ActionImportDialog
        open={importDialogOpen}
        pending={importMutation.isPending}
        onOpenChange={setImportDialogOpen}
        onSubmit={(items) => {
          if (!selectedLibraryId) {
            return;
          }
          importMutation.mutate({ libraryId: selectedLibraryId, items });
        }}
      />

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget?.kind === 'library'
                ? '删除动作库'
                : '删除动作'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.kind === 'library'
                ? `将删除动作库「${deleteTarget.library.name}」及其中的 ${deleteTarget.library.actionCount} 条动作，删除后不可恢复。`
                : `将删除动作「${
                    deleteTarget?.action.content.slice(0, 60) ?? ''
                  }${(deleteTarget?.action.content.length ?? 0) > 60 ? '…' : ''}」。`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>取消</AlertDialogCancel>
            <AlertDialogAction
              className="bg-status-live text-white hover:bg-status-live/90"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault();
                handleConfirmDelete();
              }}
            >
              {deleting ? '删除中…' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ActionTestPage;
