import {
  AlertCircle,
  ListChecks,
  Pencil,
  Plus,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';

import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { cn } from '@client/src/lib/utils';
import {
  S2S_ACTION_EVALUATION_LABELS,
  type S2SAction,
  type S2SActionEvaluation,
  type S2SActionLibrary,
} from '@shared/api.interface';

interface ActionLibraryManagerProps {
  libraries: S2SActionLibrary[];
  selectedLibraryId: string;
  librariesLoading: boolean;
  librariesError: boolean;
  actions: S2SAction[];
  actionsLoading: boolean;
  actionsError: boolean;
  activeActionId: string;
  pinActiveAction: boolean;
  canDispatch: boolean;
  evaluatingActionId: string;
  onSelectLibrary: (id: string) => void;
  onRefreshLibraries: () => void;
  onCreateLibrary: () => void;
  onRenameLibrary: (library: S2SActionLibrary) => void;
  onDeleteLibrary: (library: S2SActionLibrary) => void;
  onRefreshActions: () => void;
  onAddAction: () => void;
  onImportActions: () => void;
  onEditAction: (action: S2SAction) => void;
  onDeleteAction: (action: S2SAction) => void;
  onDispatchAction: (action: S2SAction) => void;
  onEvaluateAction: (
    action: S2SAction,
    evaluation: S2SActionEvaluation | null,
  ) => void;
}

export function ActionLibraryManager({
  libraries,
  selectedLibraryId,
  librariesLoading,
  librariesError,
  actions,
  actionsLoading,
  actionsError,
  activeActionId,
  pinActiveAction,
  canDispatch,
  evaluatingActionId,
  onSelectLibrary,
  onRefreshLibraries,
  onCreateLibrary,
  onRenameLibrary,
  onDeleteLibrary,
  onRefreshActions,
  onAddAction,
  onImportActions,
  onEditAction,
  onDeleteAction,
  onDispatchAction,
  onEvaluateAction,
}: ActionLibraryManagerProps) {
  const selectedLibrary =
    libraries.find((item) => item.id === selectedLibraryId) ?? null;
  const listRef = useRef<HTMLDivElement | null>(null);

  const orderedActions = useMemo(() => {
    const entries = actions.map((action, index) => ({
      action,
      ordinal: index + 1,
    }));
    if (!pinActiveAction || !activeActionId) {
      return entries;
    }
    const activeIndex = entries.findIndex(
      (entry) => entry.action.id === activeActionId,
    );
    if (activeIndex <= 0) {
      return entries;
    }
    const [active] = entries.splice(activeIndex, 1);
    return [active, ...entries];
  }, [actions, activeActionId, pinActiveAction]);

  useEffect(() => {
    if (!pinActiveAction || !activeActionId) {
      return;
    }
    if (!actions.some((action) => action.id === activeActionId)) {
      return;
    }
    const list = listRef.current;
    if (list) {
      list.scrollTop = 0;
    }
  }, [actions, activeActionId, pinActiveAction]);

  return (
    <aside className="panel flex h-[420px] min-w-0 flex-col overflow-hidden rounded-lg lg:h-full lg:min-h-0">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <ListChecks className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate text-[13px] font-medium">动作库</span>
          <Badge variant="outline" className="tnum text-[10px]">
            {libraries.length}
          </Badge>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label="刷新动作库"
            onClick={onRefreshLibraries}
            disabled={librariesLoading}
          >
            <RefreshCw
              className={cn(
                'h-3.5 w-3.5',
                librariesLoading && 'animate-spin',
              )}
              aria-hidden="true"
            />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7"
            aria-label="新建动作库"
            onClick={onCreateLibrary}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {librariesLoading || librariesError || libraries.length > 0 ? (
        <div className="max-h-[180px] shrink-0 space-y-1 overflow-y-auto border-b border-border p-2">
          {librariesLoading ? (
          Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-md" />
          ))
        ) : librariesError ? (
          <div className="flex items-start gap-2 rounded-md border border-status-live/40 bg-status-live/10 px-2.5 py-2 text-[11px] text-status-live">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div>读取动作库失败</div>
              <button
                type="button"
                className="mt-1 underline underline-offset-2"
                onClick={onRefreshLibraries}
              >
                重试
              </button>
            </div>
          </div>
          ) : (
            libraries.map((library) => {
            const selected = library.id === selectedLibraryId;
            return (
              <div
                key={library.id}
                className={cn(
                  'flex items-center gap-1 rounded-md border-l-2 px-1.5 py-1 transition-colors',
                  selected
                    ? 'border-primary bg-primary/10'
                    : 'border-transparent hover:bg-accent/60',
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelectLibrary(library.id)}
                  aria-pressed={selected}
                  className="min-w-0 flex-1 rounded-sm px-1 py-1 text-left"
                >
                  <div className="truncate text-[12px]">{library.name}</div>
                  <div className="mt-0.5 text-[10px] text-muted-foreground">
                    <span className="tnum">{library.actionCount}</span> 条动作
                  </div>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0 text-muted-foreground"
                  aria-label={`重命名动作库 ${library.name}`}
                  onClick={() => onRenameLibrary(library)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0 text-muted-foreground hover:text-status-live"
                  aria-label={`删除动作库 ${library.name}`}
                  onClick={() => onDeleteLibrary(library)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            );
          })
          )}
        </div>
      ) : null}

      {selectedLibrary ? (
        <>
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1">
                <div className="truncate text-[12px] font-medium">
                  {selectedLibrary.name}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0 text-muted-foreground"
                  aria-label={`重命名动作库 ${selectedLibrary.name}`}
                  onClick={() => onRenameLibrary(selectedLibrary)}
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                </Button>
              </div>
              <div className="mt-0.5 text-[10px] text-muted-foreground">
                <span className="tnum">{actions.length}</span> 条动作
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={onImportActions}>
              <Upload className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              导入
            </Button>
            <Button size="sm" onClick={onAddAction}>
              <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              添加
            </Button>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto p-2">
            {actionsLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-2 rounded-md border border-border/60 p-2"
                  >
                    <Skeleton className="h-4 w-5 shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-full" />
                      <Skeleton className="h-3.5 w-3/5" />
                    </div>
                  </div>
                ))}
              </div>
            ) : actionsError ? (
              <div className="flex flex-col items-center gap-2 rounded-md border border-status-live/40 bg-status-live/10 px-3 py-5 text-center text-[11px] text-status-live">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <span>读取动作失败</span>
                <Button variant="outline" size="sm" onClick={onRefreshActions}>
                  重试
                </Button>
              </div>
            ) : actions.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-border px-3 py-8 text-center">
                <div className="text-[12px] text-muted-foreground">
                  还没有动作
                </div>
                <Button variant="outline" size="sm" onClick={onAddAction}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  添加动作
                </Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {orderedActions.map(({ action, ordinal }) => {
                  const active = action.id === activeActionId;
                  const evaluating = action.id === evaluatingActionId;
                  return (
                    <div
                      key={action.id}
                      className={cn(
                        'flex items-start gap-2 rounded-md border px-2 py-2 transition-colors',
                        active
                          ? 'border-primary/50 bg-primary/10'
                          : 'border-border/60 bg-muted/20 hover:bg-accent/50',
                      )}
                    >
                      <span className="tnum mt-0.5 w-5 shrink-0 text-right text-[10px] text-muted-foreground">
                        {ordinal}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="whitespace-pre-wrap break-words text-[12px] leading-relaxed">
                          {action.content}
                        </div>
                        {pinActiveAction && active ? (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] text-muted-foreground">
                              动作完成
                            </span>
                            <Button
                              variant={
                                action.evaluation === 'good'
                                  ? 'default'
                                  : 'outline'
                              }
                              size="sm"
                              className="h-6 gap-1 px-2 text-[10px]"
                              aria-pressed={action.evaluation === 'good'}
                              aria-label="标记动作完成得好"
                              title={
                                action.evaluation === 'good'
                                  ? '已是「好」，再次点击取消'
                                  : '标记为「好」'
                              }
                              disabled={evaluating}
                              onClick={() =>
                                onEvaluateAction(
                                  action,
                                  action.evaluation === 'good' ? null : 'good',
                                )
                              }
                            >
                              <ThumbsUp
                                className="size-3"
                                aria-hidden="true"
                              />
                              好
                            </Button>
                            <Button
                              variant={
                                action.evaluation === 'bad'
                                  ? 'destructive'
                                  : 'outline'
                              }
                              size="sm"
                              className="h-6 gap-1 px-2 text-[10px]"
                              aria-pressed={action.evaluation === 'bad'}
                              aria-label="标记动作完成得不好"
                              title={
                                action.evaluation === 'bad'
                                  ? '已是「不好」，再次点击取消'
                                  : '标记为「不好」'
                              }
                              disabled={evaluating}
                              onClick={() =>
                                onEvaluateAction(
                                  action,
                                  action.evaluation === 'bad' ? null : 'bad',
                                )
                              }
                            >
                              <ThumbsDown
                                className="size-3"
                                aria-hidden="true"
                              />
                              不好
                            </Button>
                          </div>
                        ) : action.evaluation ? (
                          <div className="mt-1.5">
                            <Badge
                              variant={
                                action.evaluation === 'good'
                                  ? 'default'
                                  : 'destructive'
                              }
                              className="text-[10px]"
                            >
                              {S2S_ACTION_EVALUATION_LABELS[action.evaluation]}
                            </Badge>
                          </div>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-7 gap-1 px-2 text-[10px]"
                          aria-label={`立即下发第 ${ordinal} 条动作`}
                          title={
                            canDispatch
                              ? '立即下发这条动作'
                              : '开启 Avatar Live 后可手动下发'
                          }
                          onClick={() => onDispatchAction(action)}
                          disabled={!canDispatch}
                        >
                          <Zap className="h-3 w-3" aria-hidden="true" />
                          下发
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          aria-label={`编辑第 ${ordinal} 条动作`}
                          onClick={() => onEditAction(action)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-status-live"
                          aria-label={`删除第 ${ordinal} 条动作`}
                          onClick={() => onDeleteAction(action)}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <ListChecks className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <div className="text-[13px] font-medium">先新建一个动作库</div>
          <Button onClick={onCreateLibrary}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
            新建动作库
          </Button>
        </div>
      )}
    </aside>
  );
}
