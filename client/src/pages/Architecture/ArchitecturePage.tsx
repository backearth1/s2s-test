import {
  Download,
  FileCode2,
  FileText,
  Workflow,
} from 'lucide-react';
import { useRef } from 'react';
import { toast } from 'sonner';

import ArchitectureDiagram from '@client/src/features/architecture/architecture-diagram';
import {
  ARCHITECTURE_FC_SPECS,
  ARCHITECTURE_INPUTS,
  ARCHITECTURE_MECHANISMS,
  ARCHITECTURE_PERSONA_DRIVEN_PORTS,
  ARCHITECTURE_PERSONA_SUMMARY,
  ARCHITECTURE_STARTUP_STEPS,
  ARCHITECTURE_SUBTITLE,
  ARCHITECTURE_TITLE,
  ARCHITECTURE_VIDU_MESSAGE_TYPES,
  type ArchitectureFcSpec,
  type ArchitectureInput,
  type ArchitectureMechanism,
  type ArchitecturePersonaDrivenPort,
  type ViduMessageType,
} from '@client/src/features/architecture/architecture-data';
import {
  exportArchitectureHtml,
  exportArchitectureMarkdown,
  exportArchitectureSvg,
} from '@client/src/features/architecture/export';
import { buttonVariants } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';

const ArchitecturePage = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const handleExportHtml = (): void => {
    try {
      exportArchitectureHtml(svgRef.current);
      toast.success('已导出 HTML');
    } catch {
      toast.error('导出 HTML 失败');
    }
  };

  const handleExportMarkdown = (): void => {
    try {
      exportArchitectureMarkdown();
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
            {ARCHITECTURE_SUBTITLE} 当前页可直接导出 HTML、Markdown 与 SVG，用于导入飞书文档。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'default', size: 'sm' }))}
            onClick={handleExportHtml}
          >
            <FileCode2 className="h-4 w-4" aria-hidden="true" />
            导出 HTML
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            onClick={handleExportMarkdown}
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            导出 Markdown
          </button>
          <button
            type="button"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
            onClick={handleExportSvg}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            导出 SVG
          </button>
        </div>
      </header>

      <section className="panel overflow-hidden rounded-xl" aria-label="S2 与 Omini 交互流程图">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <div className="text-[14px] font-medium">交互流程图</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              用户输入 → Omini 内部人设决策 → 语音 / 三类 FC 端口 → Vidu 控制 → 数字人渲染
            </div>
          </div>
          <div className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
            动作 FC 每轮 1 次；动作 / 离线视频 / 参考图互不互斥
          </div>
        </div>
        <div className="overflow-x-auto bg-[#fbfaf6] p-2">
          <ArchitectureDiagram svgRef={svgRef} />
        </div>
      </section>

      <section>
        <div className="mb-3">
          <h2 className="font-display text-[18px] font-semibold">
            Omini 内部的人设定义
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            {ARCHITECTURE_PERSONA_SUMMARY}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ARCHITECTURE_PERSONA_DRIVEN_PORTS.map((port: ArchitecturePersonaDrivenPort) => (
            <div key={port.id} className="panel rounded-lg p-4">
              <div className="flex flex-wrap items-baseline gap-1.5 text-[13px] font-medium">
                {port.personaTitle}
                <code className="break-all font-mono text-[11px] text-muted-foreground">
                  {port.personaField}
                </code>
              </div>
              <div className="mt-2 text-[12px] text-muted-foreground">
                {port.defines}
              </div>
              <div className="mt-1.5 text-[12px] text-foreground/90">
                {port.effect}
              </div>
              <div className="mt-2 text-[12px] font-medium text-status-warn">
                → {port.portTitle}（{port.portType}）
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                真实案例：{port.realCase}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3">
          <h2 className="font-display text-[18px] font-semibold">
            三类 FC 业务逻辑（真实案例）
          </h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            perform_action 已合并意图动作与动作库两种模式，每轮必须且只能调用一次；离线视频、参考图与动作 FC 互不互斥，可同轮同时下发。案例取自当前项目的人设、动作库、图集和历史会话。
          </p>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {ARCHITECTURE_FC_SPECS.map((spec: ArchitectureFcSpec, index: number) => (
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
                <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
                  <dt className="text-muted-foreground">注册条件</dt>
                  <dd className="break-words text-foreground/90">{spec.register}</dd>
                </div>
                <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
                  <dt className="text-muted-foreground">真实案例</dt>
                  <dd className="break-words text-status-warn">{spec.example}</dd>
                </div>
                <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
                  <dt className="text-muted-foreground">业务逻辑</dt>
                  <dd className="break-words text-foreground/90">{spec.logic}</dd>
                </div>
                <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-2">
                  <dt className="text-muted-foreground">Vidu 控制</dt>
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
          <h2 className="font-display text-[18px] font-semibold">用户输入</h2>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            Omini 只接收用户语音、用户文字和可选视频；人设定义在 Omini 内部，不是输入。FC 工具结果是 FC 执行后的中间产物，在引擎里回传 Omini，不放在输入区。
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {ARCHITECTURE_INPUTS.map((input: ArchitectureInput) => (
            <div key={input.title} className="panel rounded-lg p-4">
              <div className="flex items-center gap-2 text-[13px] font-medium">
                <span className="tnum text-status-flow">{input.index}</span>
                {input.title}
              </div>
              <div className="mt-2 space-y-0.5 text-[12px] text-muted-foreground">
                {input.lines.map((line: string) => (
                  <div key={line}>{line}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3">
          <h2 className="font-display text-[18px] font-semibold">关键机制</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ARCHITECTURE_MECHANISMS.map((item: ArchitectureMechanism) => (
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
          <h2 className="font-display text-[18px] font-semibold">从启动到直播</h2>
        </div>
        <div className="panel flex flex-wrap items-center gap-2 rounded-lg p-4">
          {ARCHITECTURE_STARTUP_STEPS.map((step: string, index: number) => (
            <div key={step} className="flex items-center gap-2">
              <span className="flex items-center gap-2 rounded-full border border-border bg-muted/50 px-3 py-1.5 text-[12px]">
                <span className="tnum flex h-5 w-5 items-center justify-center rounded-full bg-primary/12 text-[10px] font-semibold text-primary">
                  {index + 1}
                </span>
                {step}
              </span>
              {index < ARCHITECTURE_STARTUP_STEPS.length - 1 ? (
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
          {ARCHITECTURE_VIDU_MESSAGE_TYPES.map((item: ViduMessageType) => (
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
        导出文件包含「{ARCHITECTURE_TITLE}」流程图、三类 FC 业务逻辑与真实案例、关键机制、启动链路与 Vidu 消息类型。HTML 可直接用浏览器打开后打印为 PDF，Markdown 可用于导入飞书文档。
      </footer>
    </div>
  );
};

export default ArchitecturePage;
