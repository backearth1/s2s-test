import { useQuery } from '@tanstack/react-query';
import {
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Film,
  RefreshCw,
  Workflow,
} from 'lucide-react';
import { useMemo, useRef } from 'react';
import { toast } from 'sonner';

import { s2sApi } from '@client/src/api/s2s';
import ArchitectureDiagram from '@client/src/features/architecture/architecture-diagram';
import {
  ARCHITECTURE_REPO_URL,
  ARCHITECTURE_TARGET_PERSONA_NAME,
  ARCHITECTURE_TITLE,
  applyVideoThumbnails,
  buildArchitectureModel,
  collectVideoUrls,
  type ArchitectureFcSpec,
  type ArchitectureMechanism,
  type ArchitectureMediaItem,
  type ArchitectureModel,
  type ArchitectureNodeGroup,
  type ArchitectureOminiRow,
  type ArchitecturePersonaCard,
  type ViduMessageType,
} from '@client/src/features/architecture/architecture-data';
import { useVideoThumbnails } from '@client/src/features/architecture/use-video-thumbnails';
import {
  exportArchitectureHtml,
  exportArchitectureMarkdown,
  exportArchitectureSvg,
} from '@client/src/features/architecture/export';
import { buttonVariants } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { cn } from '@client/src/lib/utils';
import type {
  S2SActionLibrary,
  S2SAvatar,
  S2SPersona,
  S2SReferenceAsset,
} from '@shared/api.interface';

const EMPTY_PERSONAS: S2SPersona[] = [];
const EMPTY_LIBRARIES: S2SActionLibrary[] = [];
const EMPTY_REFERENCES: S2SReferenceAsset[] = [];
const EMPTY_AVATARS: S2SAvatar[] = [];

function formatUpdatedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

const ArchitecturePage = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const personasQuery = useQuery({
    queryKey: ['s2s', 'personas'],
    queryFn: () => s2sApi.listPersonas(),
    refetchOnMount: 'always',
  });
  const librariesQuery = useQuery({
    queryKey: ['s2s', 'action-libraries'],
    queryFn: () => s2sApi.listActionLibraries(),
    refetchOnMount: 'always',
  });
  const referencesQuery = useQuery({
    queryKey: ['s2s', 'reference-images'],
    queryFn: () => s2sApi.listReferenceAssets(),
    refetchOnMount: 'always',
  });
  const avatarsQuery = useQuery({
    queryKey: ['s2s', 'avatars'],
    queryFn: () => s2sApi.listAvatars(),
    refetchOnMount: 'always',
  });

  const personas = personasQuery.data?.items ?? EMPTY_PERSONAS;
  const libraries = librariesQuery.data?.items ?? EMPTY_LIBRARIES;
  const referenceAssets = referencesQuery.data?.items ?? EMPTY_REFERENCES;
  const avatars = avatarsQuery.data?.items ?? EMPTY_AVATARS;

  const targetPersona = useMemo<S2SPersona | null>(
    () =>
      personas.find(
        (persona: S2SPersona) =>
          persona.name.trim() === ARCHITECTURE_TARGET_PERSONA_NAME,
      ) ?? null,
    [personas],
  );

  const baseModel = useMemo<ArchitectureModel | null>(() => {
    if (!targetPersona) {
      return null;
    }
    return buildArchitectureModel({
      persona: targetPersona,
      actionLibraries: libraries,
      referenceAssets,
      avatars,
    });
  }, [targetPersona, libraries, referenceAssets, avatars]);

  const videoUrls = useMemo<string[]>(() =>
    baseModel ? collectVideoUrls(baseModel) : [],
  [baseModel]);
  const videoThumbnails = useVideoThumbnails(videoUrls);
  const model = useMemo<ArchitectureModel | null>(() => {
    if (!baseModel) {
      return null;
    }
    return applyVideoThumbnails(baseModel, videoThumbnails);
  }, [baseModel, videoThumbnails]);

  const isLoading =
    personasQuery.isLoading ||
    librariesQuery.isLoading ||
    referencesQuery.isLoading ||
    avatarsQuery.isLoading;
  const isFetching =
    personasQuery.isFetching ||
    librariesQuery.isFetching ||
    referencesQuery.isFetching ||
    avatarsQuery.isFetching;
  const loadError =
    personasQuery.error ??
    librariesQuery.error ??
    referencesQuery.error ??
    avatarsQuery.error;

  const refreshAll = (): void => {
    void Promise.all([
      personasQuery.refetch(),
      librariesQuery.refetch(),
      referencesQuery.refetch(),
      avatarsQuery.refetch(),
    ]);
  };

  const handleExportHtml = (): void => {
    if (!model) {
      toast.error('人设数据尚未加载');
      return;
    }
    try {
      exportArchitectureHtml(svgRef.current, model);
      toast.success('已导出 HTML');
    } catch {
      toast.error('导出 HTML 失败');
    }
  };

  const handleExportMarkdown = (): void => {
    if (!model) {
      toast.error('人设数据尚未加载');
      return;
    }
    try {
      exportArchitectureMarkdown(model);
      toast.success('已导出 Markdown');
    } catch {
      toast.error('导出 Markdown 失败');
    }
  };

  const handleExportSvg = (): void => {
    try {
      exportArchitectureSvg(svgRef.current);
      toast.success('已导出 SVG');
    } catch {
      toast.error('导出 SVG 失败');
    }
  };

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1200px] flex-col gap-5 px-4 py-6 lg:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/30 bg-primary/10">
              <Workflow className="h-4 w-4 text-primary" aria-hidden="true" />
            </span>
            <h1 className="font-display text-[24px] font-semibold">流程架构</h1>
          </div>
          <p className="mt-1 max-w-[760px] text-[13px] text-muted-foreground">
            {model?.subtitle ??
              (isLoading
                ? '正在读取人设库配置...'
                : `未找到人设「${ARCHITECTURE_TARGET_PERSONA_NAME}」，请先到人设库补充。`)}{' '}
            当前页可直接导出 HTML、Markdown 与 SVG。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={ARCHITECTURE_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            GitHub 仓库
          </a>
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
            onClick={handleExportHtml}
            disabled={!model}
          >
            <FileCode2 className="h-4 w-4" aria-hidden="true" />
            导出 HTML
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            onClick={handleExportMarkdown}
            disabled={!model}
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            导出 Markdown
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            onClick={handleExportSvg}
            disabled={!model}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            导出 SVG
          </button>
        </div>
      </header>

      {isLoading ? (
        <>
          <section className="panel rounded-xl p-4">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="mt-4 h-[540px] w-full rounded-lg" />
          </section>
          <div className="grid gap-3 lg:grid-cols-2">
            {[0, 1, 2, 3].map((item: number) => (
              <div key={item} className="panel rounded-lg p-4">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="mt-3 h-14 w-full" />
                <Skeleton className="mt-3 h-8 w-full" />
              </div>
            ))}
          </div>
        </>
      ) : loadError ? (
        <section className="panel flex flex-col items-center gap-3 rounded-xl p-10 text-center">
          <div className="text-[13px] text-muted-foreground">
            人设数据加载失败：{getApiErrorMessage(loadError, '请稍后重试')}
          </div>
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            onClick={refreshAll}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            重新加载
          </button>
        </section>
      ) : !model ? (
        <section className="panel flex flex-col items-center gap-2 rounded-xl p-10 text-center">
          <div className="text-[13px] text-muted-foreground">
            人设库里没有「{ARCHITECTURE_TARGET_PERSONA_NAME}」，请先到人设库创建或补充人设数据。
          </div>
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            onClick={refreshAll}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            刷新
          </button>
        </section>
      ) : (
        <>
          {model.missingFields.length > 0 ? (
            <div className="flex flex-wrap items-start gap-x-2 gap-y-1 rounded-lg border border-status-warn/35 bg-status-warn/10 px-3 py-2 text-[12px] leading-relaxed text-status-warn">
              <span className="font-medium">当前人设待补充：</span>
              <span>{model.missingFields.join('、')}</span>
              <span className="text-status-warn/80">
                图中已按「未配置」占位；到人设库补充 {model.personaName} 后刷新即自动替换。
              </span>
            </div>
          ) : null}

          <section className="panel overflow-hidden rounded-xl" aria-label="S2 与 Omini 交互流程图">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div>
                <div className="text-[14px] font-medium">交互流程图</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  用户输入 → 左侧人设 → 中间 Omini 的 instructions + FC 实现 → 右侧 Vidu 渲染
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
                  数据来自人设库 · {model.personaName} · 更新于{' '}
                  {formatUpdatedAt(model.personaUpdatedAt)}
                </span>
                <button
                  type="button"
                  className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] transition-colors hover:bg-muted/50"
                  onClick={refreshAll}
                  disabled={isFetching}
                  aria-label="刷新人设数据"
                >
                  <RefreshCw
                    className={cn('h-3 w-3', isFetching && 'animate-spin')}
                    aria-hidden="true"
                  />
                  刷新
                </button>
              </div>
            </div>
            <div className="overflow-x-auto bg-[#fbfaf6] p-2">
              <ArchitectureDiagram svgRef={svgRef} model={model} />
            </div>
          </section>

          <section>
            <div className="mb-3">
              <h2 className="font-display text-[18px] font-semibold">
                人设只写业务内容：{model.personaName}
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                说什么、做什么、特殊情况怎么办都直接取人设库配置；形象图只展示图片预览。
              </p>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {model.personaCards.map((card: ArchitecturePersonaCard) => (
                <div key={card.id} className="panel rounded-lg p-4">
                  <div className="flex items-center gap-2 text-[14px] font-medium">
                    {card.label}
                  </div>
                  {card.id === 'avatar' ? (
                    model.avatarCoverUrl ? (
                      <Image
                        src={model.avatarCoverUrl}
                        alt={`${model.personaName} 的形象`}
                        width={80}
                        sizes="80px"
                        className="mt-2.5 h-[100px] w-20 rounded-md border border-border object-contain"
                      />
                    ) : null
                  ) : card.groups.length > 0 ? (
                    <div className="mt-2.5 space-y-2">
                      {card.groups.map((group: ArchitectureNodeGroup) => (
                        <div
                          key={group.id}
                          className="rounded-md border border-border/70 bg-muted/20 p-2.5"
                        >
                          <div className="text-[12px] font-medium text-foreground">
                            {group.label}
                          </div>
                          <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed text-foreground/90">
                            {group.lines.map((line: string) => (
                              <li
                                key={line}
                                className="whitespace-pre-wrap break-words"
                              >
                                · {line}
                              </li>
                            ))}
                          </ul>
                          {group.media.length > 0 ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {group.media.map((item: ArchitectureMediaItem) =>
                                item.thumbnailUrl || item.kind === 'image' ? (
                                  <Image
                                    key={item.id}
                                    src={item.thumbnailUrl ?? item.url}
                                    alt={
                                      item.kind === 'video'
                                        ? `离线视频 ${item.label}`
                                        : `参考图 ${item.label}`
                                    }
                                    width={item.kind === 'video' ? 64 : 48}
                                    sizes={item.kind === 'video' ? '64px' : '48px'}
                                    className={
                                      item.kind === 'video'
                                        ? 'h-12 w-16 rounded-md border border-border bg-black/80 object-contain'
                                        : 'h-12 w-12 rounded-md border border-border object-cover'
                                    }
                                  />
                                ) : (
                                  <div
                                    key={item.id}
                                    className="flex h-12 w-16 items-center justify-center rounded-md border border-border bg-muted/60 text-muted-foreground"
                                    aria-label={`离线视频 ${item.label}`}
                                  >
                                    <Film className="h-4 w-4" aria-hidden="true" />
                                  </div>
                                )
                              )}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2.5 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-foreground/90">
                      {card.lines.join('\n')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3">
              <h2 className="font-display text-[18px] font-semibold">
                Omini 里怎么实现
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                Omini 负责人设到 instructions 与 FC tools 的装配：instruction 决定说什么，perform_action 决定每轮做什么，特殊规则命中时再调用对应 FC。
              </p>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {model.ominiRows.map((row: ArchitectureOminiRow) => (
                <div key={row.id} className="panel rounded-lg p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <code className="break-all text-[13px] font-semibold text-foreground">
                      {row.title}
                    </code>
                    <span className="rounded-md border border-status-flow/35 bg-status-flow/10 px-2 py-0.5 text-[11px] font-medium text-status-flow">
                      {row.badge}
                    </span>
                  </div>
                  {row.groups.length > 0 ? (
                    <div className="mt-2.5 space-y-2">
                      {row.groups.map((group: ArchitectureNodeGroup) => (
                        <div
                          key={group.id}
                          className="rounded-md border border-border/70 bg-muted/20 p-2.5"
                        >
                          <div className="text-[12px] font-medium text-foreground">
                            {group.label}
                          </div>
                          <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed text-foreground/90">
                            {group.lines.map((line: string) => (
                              <li
                                key={line}
                                className="whitespace-pre-wrap break-words"
                              >
                                · {line}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <ul className="mt-2.5 space-y-1 text-[12px] leading-relaxed text-foreground/90">
                      {row.lines.map((line: string) => (
                        <li
                          key={line}
                          className="whitespace-pre-wrap break-words"
                        >
                          · {line}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3">
              <h2 className="font-display text-[18px] font-semibold">
                三个动作 FC 怎么分工
              </h2>
              <p className="mt-0.5 text-[12px] text-muted-foreground">
                动作 FC 每轮固定存在；离线视频和参考图只有人设配置了对应规则才出现。三者可以同轮叠加，互不占用。
              </p>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              {model.fcSpecs.map((spec: ArchitectureFcSpec, index: number) => (
                <article
                  key={spec.id}
                  className="panel rounded-lg p-4 transition-colors duration-200 hover:border-primary/40"
                >
                  <div className="flex items-center gap-2">
                    <span className="tnum inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-status-flow/35 bg-status-flow/10 px-1.5 text-[11px] font-semibold text-status-flow">
                      0{index + 1}
                    </span>
                    <code className="break-all text-[13px] font-semibold text-foreground">
                      {spec.name}
                    </code>
                  </div>
                  <dl className="mt-3 grid gap-2 text-[12px]">
                    <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-2">
                      <dt className="text-muted-foreground">何时出现</dt>
                      <dd className="break-words text-foreground/90">{spec.when}</dd>
                    </div>
                    <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-2">
                      <dt className="text-muted-foreground">例子</dt>
                      <dd className="break-words text-status-warn">{spec.example}</dd>
                    </div>
                    <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-2">
                      <dt className="text-muted-foreground">规则</dt>
                      <dd className="break-words text-foreground/90">{spec.logic}</dd>
                    </div>
                    <div className="grid grid-cols-[68px_minmax(0,1fr)] gap-2">
                      <dt className="text-muted-foreground">数字人收到</dt>
                      <dd className="break-words text-foreground/90">
                        <code className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-primary">
                          {spec.viduTitle}
                        </code>
                        <span className="ml-1.5 text-muted-foreground">
                          {spec.viduLines.join('；')}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3">
              <h2 className="font-display text-[18px] font-semibold">关键点</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {model.mechanisms.map((item: ArchitectureMechanism) => (
                <div key={item.title} className="panel rounded-lg p-4">
                  <div className="text-[13px] font-medium">{item.title}</div>
                  <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3">
              <h2 className="font-display text-[18px] font-semibold">启动顺序</h2>
            </div>
            <div className="panel flex flex-wrap items-center gap-2 rounded-lg p-4">
              {model.startupSteps.map((step: string, index: number) => (
                <div key={step} className="flex items-center gap-2">
                  <span className="flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-[12px]">
                    <span className="tnum flex h-5 w-5 items-center justify-center rounded-full bg-primary/12 text-[10px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    {step}
                  </span>
                  {index < model.startupSteps.length - 1 ? (
                    <span className="text-[11px] text-muted-foreground" aria-hidden="true">
                      →
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-3">
              <h2 className="font-display text-[18px] font-semibold">Vidu 消息类型</h2>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {model.viduMessageTypes.map((item: ViduMessageType) => (
                <div
                  key={item.type}
                  className="flex items-start gap-3 rounded-lg border border-border bg-card/60 px-3 py-2.5"
                >
                  <code className="tnum shrink-0 rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary">
                    type={item.type}
                  </code>
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium">{item.label}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{item.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <footer className="rounded-lg border border-dashed border-border px-4 py-3 text-[11px] text-muted-foreground">
            导出文件包含「{ARCHITECTURE_TITLE}」流程图、{model.personaName} 人设示例、Omini 内部 FC 实现、三个动作 FC、关键点、启动顺序与 Vidu 消息类型。HTML 可直接用浏览器打开后打印为 PDF，Markdown 可用于导入飞书文档。
          </footer>
        </>
      )}
    </div>
  );
};

export default ArchitecturePage;
