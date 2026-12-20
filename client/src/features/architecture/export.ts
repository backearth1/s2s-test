import {
  ARCHITECTURE_FC_SPECS,
  ARCHITECTURE_INPUTS,
  ARCHITECTURE_MECHANISMS,
  ARCHITECTURE_STARTUP_STEPS,
  ARCHITECTURE_SUBTITLE,
  ARCHITECTURE_TITLE,
  ARCHITECTURE_VIDU_MESSAGE_TYPES,
  type ArchitectureFcSpec,
  type ArchitectureInput,
  type ArchitectureMechanism,
  type ViduMessageType,
} from './architecture-data';

const MARKDOWN_FENCE = '```';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function serializeArchitectureSvg(svg: SVGSVGElement | null): string {
  if (!svg) {
    return '';
  }
  const clone = svg.cloneNode(true);
  if (!(clone instanceof SVGSVGElement)) {
    return '';
  }
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '1500');
  clone.setAttribute('height', '1680');
  clone.removeAttribute('style');
  return new XMLSerializer().serializeToString(clone);
}

const MERMAID_DIAGRAM = `flowchart LR
  subgraph IN["Omini 输入"]
    direction TB
    I1["① 系统指令<br/>人设 persona + 行为规则<br/>+ 已注册 FC schema"]
    I2["② 用户语音<br/>麦克风 → WebRTC 音频"]
    I3["③ 可选视频<br/>摄像头帧 → WebRTC 视频轨"]
    I4["④ FC 工具结果<br/>function_call_output"]
  end

  O["Qwen-Omni Realtime<br/>VAD / ASR / 理解 / 生成 / FC 决策"]

  subgraph OUT["Omini 输出"]
    direction TB
    O1["语音输出<br/>24k PCM"]
    O2["文本输出<br/>assistant 文本 / 字幕"]
    O3["function_call 输出"]
  end

  subgraph ENG["浏览器 S2S Engine<br/>动作类 FC 每轮只生效 1 个"]
    direction TB
    FEED["PcmFeeder<br/>48B/ms 音频喂流"]
    TEXT["按句发送 type=10<br/>回复文本"]
    LOCK{"动作类 FC<br/>turnActionTriggered？"}
    SKIP["跳过该 FC<br/>返回 skipped"]
    DISPATCH["按 FC name 分发"]
    Q1["动作队列<br/>等首帧音频或首段 type=10"]
    Q3["动作队列<br/>等首帧音频或首段 type=10"]
    IMM["立即下发<br/>清空待发动作"]
    RAND["随机选动作<br/>从动作库取一条"]
    IMG["随机选图<br/>取 data URI<br/>等 type=12 / type=104"]
    FB["回传 function_call_output<br/>未播报时才 response.create"]
  end

  subgraph FCS["四类 FC（示例）"]
    direction TB
    F1["perform_action<br/>例：description='微笑挥手'"]
    F2["play_offline_video<br/>例：video_index=1"]
    F3["trigger_action_library<br/>例：rule_index=1<br/>随机动作：'拿起桌上的水杯'"]
    F4["trigger_reference_image<br/>例：rule_index=1<br/>随机背景图：img01"]
  end

  subgraph VD["Vidu 控制"]
    direction TB
    V1["type=9 动作<br/>content='微笑挥手'"]
    V2["type=16 switch_avatar<br/>avatar_id + switch_videos:[URL]"]
    V3["type=9 动作<br/>content='拿起桌上的水杯'"]
    V4["type=11 prompt_operation<br/>op_type='switch'<br/>kind='background'<br/>仅 S3"]
  end

  V0["Vidu WebSocket 信令<br/>type=1 conn_init / 5 / 7<br/>type=9 / 10 / 11 / 12 / 16 / 104"]
  R["Vidu 数字人组件<br/>口型 / 动作 / 离线视频 / 参考图"]
  A["ARTC 主舞台<br/>画面 + 声音"]

  I1 --> O
  I2 --> O
  I3 --> O
  I4 --> O

  O --> O1 --> FEED --> V0
  O --> O2 --> TEXT --> V0
  O --> O3 --> LOCK

  LOCK -- "否：本轮首个动作类 FC" --> DISPATCH
  LOCK -- "是：同轮后续 FC" --> SKIP

  DISPATCH --> F1 --> Q1 --> V1
  DISPATCH --> F2 --> IMM --> V2
  DISPATCH --> F3 --> RAND --> Q3 --> V3
  DISPATCH --> F4 --> IMG --> V4

  V1 --> V0
  V2 --> V0
  V3 --> V0
  V4 --> V0
  V0 --> R --> A

  SKIP --> FB
  F1 --> FB
  F2 --> FB
  F3 --> FB
  F4 --> FB
  FB --> I4`;

export function buildArchitectureHtml(svgMarkup: string): string {
  const inputItems: string = ARCHITECTURE_INPUTS.map(
    (input: ArchitectureInput) => `
      <div class="mini-card">
        <div class="mini-title">${escapeHtml(input.index)} ${escapeHtml(input.title)}</div>
        ${input.lines.map((line: string) => `<div class="mini-line">${escapeHtml(line)}</div>`).join('')}
      </div>`,
  ).join('');

  const fcCards: string = ARCHITECTURE_FC_SPECS.map(
    (spec: ArchitectureFcSpec, index: number) => `
      <article class="fc-card">
        <div class="fc-head">
          <span class="fc-index">0${index + 1}</span>
          <code class="fc-name">${escapeHtml(spec.name)}</code>
        </div>
        <dl>
          <div><dt>注册条件</dt><dd>${escapeHtml(spec.register)}</dd></div>
          <div><dt>示例</dt><dd><code>${escapeHtml(spec.example)}</code></dd></div>
          <div><dt>执行</dt><dd>${escapeHtml(spec.execution)}</dd></div>
          <div><dt>Vidu 控制</dt><dd><code>${escapeHtml(spec.viduTitle)}</code> · ${escapeHtml(spec.viduLines.join(' '))}</dd></div>
        </dl>
      </article>`,
  ).join('');

  const mechanismCards: string = ARCHITECTURE_MECHANISMS.map(
    (item: ArchitectureMechanism) => `
      <div class="mechanism-card">
        <div class="mechanism-title">${escapeHtml(item.title)}</div>
        <p>${escapeHtml(item.detail)}</p>
      </div>`,
  ).join('');

  const startupSteps: string = ARCHITECTURE_STARTUP_STEPS.map(
    (step: string, index: number) => `
      <div class="step">
        <span class="step-index">${index + 1}</span>
        <span>${escapeHtml(step)}</span>
      </div>`,
  ).join('');

  const messageRows: string = ARCHITECTURE_VIDU_MESSAGE_TYPES.map(
    (item: ViduMessageType) => `
      <tr>
        <td><code>type=${escapeHtml(item.type)}</code></td>
        <td>${escapeHtml(item.label)}</td>
        <td>${escapeHtml(item.detail)}</td>
      </tr>`,
  ).join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(ARCHITECTURE_TITLE)}</title>
  <style>
    :root {
      color-scheme: light;
      --ink: #1f2a24;
      --muted: #5f6b63;
      --border: #d8d4c8;
      --paper: #fbfaf6;
      --card: #ffffff;
      --accent: #2f7d47;
      --accent-soft: #e9f6ec;
      --amber: #c48a1b;
      --violet: #8157c2;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--paper);
      color: var(--ink);
      font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
      line-height: 1.65;
    }
    .page { max-width: 1180px; margin: 0 auto; padding: 40px 28px 64px; }
    header { margin-bottom: 28px; }
    h1 { margin: 0; font-size: 34px; letter-spacing: -0.02em; }
    .subtitle { margin: 8px 0 0; color: var(--muted); font-size: 16px; }
    h2 { margin: 36px 0 14px; font-size: 22px; letter-spacing: -0.01em; }
    .diagram {
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 14px;
      overflow: hidden;
    }
    .diagram svg { display: block; width: 100%; height: auto; min-width: 0 !important; }
    .grid { display: grid; gap: 14px; }
    .grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .mini-card, .mechanism-card, .fc-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
    }
    .mini-title, .mechanism-title { font-weight: 650; margin-bottom: 6px; }
    .mini-line { color: var(--muted); font-size: 13px; }
    .fc-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
    .fc-index {
      display: inline-flex;
      width: 26px;
      height: 26px;
      align-items: center;
      justify-content: center;
      border-radius: 8px;
      background: #f4ecff;
      color: var(--violet);
      font-size: 12px;
      font-weight: 700;
    }
    .fc-name { color: var(--violet); font-size: 14px; font-weight: 650; }
    dl { margin: 0; display: grid; gap: 8px; }
    dl div { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 8px; }
    dt { color: var(--muted); font-size: 12px; }
    dd { margin: 0; font-size: 13px; }
    code {
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
      background: #f3f4f1;
      border: 1px solid #e3e1d9;
      border-radius: 5px;
      padding: 1px 5px;
      font-size: 12px;
      word-break: break-word;
    }
    .mechanism-card p { margin: 0; color: var(--muted); font-size: 13px; }
    .steps { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
    .step {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 8px 14px;
      font-size: 13px;
    }
    .step-index {
      display: inline-flex;
      width: 20px;
      height: 20px;
      align-items: center;
      justify-content: center;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 11px;
      font-weight: 700;
    }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid var(--border); border-radius: 12px; overflow: hidden; }
    th, td { text-align: left; padding: 10px 14px; border-bottom: 1px solid var(--border); font-size: 13px; vertical-align: top; }
    th { background: #f4f3ee; color: var(--muted); font-weight: 600; }
    tr:last-child td { border-bottom: 0; }
    footer { margin-top: 36px; color: var(--muted); font-size: 12px; }
    @media (max-width: 900px) {
      .grid-4, .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 620px) {
      .page { padding: 24px 16px 48px; }
      .grid-4, .grid-2 { grid-template-columns: 1fr; }
      h1 { font-size: 28px; }
    }
    @media print {
      .page { max-width: none; padding: 0; }
      .diagram { break-inside: avoid; }
      .fc-card, .mechanism-card, .mini-card { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main class="page">
    <header>
      <h1>${escapeHtml(ARCHITECTURE_TITLE)}</h1>
      <p class="subtitle">${escapeHtml(ARCHITECTURE_SUBTITLE)}</p>
    </header>

    <h2>交互流程图</h2>
    <div class="diagram">${svgMarkup}</div>

    <h2>Omini 输入</h2>
    <div class="grid grid-4">${inputItems}</div>

    <h2>四类 FC 速查</h2>
    <div class="grid grid-2">${fcCards}</div>

    <h2>关键机制</h2>
    <div class="grid grid-4">${mechanismCards}</div>

    <h2>从启动到直播</h2>
    <div class="steps">${startupSteps}</div>

    <h2>Vidu 消息类型</h2>
    <table>
      <thead><tr><th>类型</th><th>名称</th><th>说明</th></tr></thead>
      <tbody>${messageRows}</tbody>
    </table>

    <footer>由 S2S测试 · 流程架构页导出</footer>
  </main>
</body>
</html>`;
}

export function buildArchitectureMarkdown(): string {
  const lines: string[] = [];
  lines.push(`# ${ARCHITECTURE_TITLE}`, '', ARCHITECTURE_SUBTITLE, '');
  lines.push('## 交互流程图', '', `${MARKDOWN_FENCE}mermaid`, MERMAID_DIAGRAM, MARKDOWN_FENCE, '');

  lines.push('## Omini 输入', '');
  ARCHITECTURE_INPUTS.forEach((input: ArchitectureInput) => {
    lines.push(`- **${input.index} ${input.title}**：${input.lines.join('；')}`);
  });
  lines.push('');

  lines.push('## 四类 FC 速查', '');
  ARCHITECTURE_FC_SPECS.forEach((spec: ArchitectureFcSpec, index: number) => {
    lines.push(`### ${index + 1}. \`${spec.name}\``, '');
    lines.push(`- 注册条件：${spec.register}`);
    lines.push(`- 示例：\`${spec.example}\``);
    lines.push(`- 执行：${spec.execution}`);
    lines.push(`- Vidu 控制：\`${spec.viduTitle}\` — ${spec.viduLines.join('；')}`, '');
  });

  lines.push('## 关键机制', '');
  ARCHITECTURE_MECHANISMS.forEach((item: ArchitectureMechanism) => {
    lines.push(`- **${item.title}**：${item.detail}`);
  });
  lines.push('');

  lines.push('## 从启动到直播', '');
  lines.push(ARCHITECTURE_STARTUP_STEPS.map((step: string, index: number) => `${index + 1}. ${step}`).join('\n'), '');

  lines.push('## Vidu 消息类型', '', '| 类型 | 名称 | 说明 |', '|---|---|---|');
  ARCHITECTURE_VIDU_MESSAGE_TYPES.forEach((item: ViduMessageType) => {
    lines.push(`| \`type=${item.type}\` | ${item.label} | ${item.detail} |`);
  });
  lines.push('', '---', '', '由 S2S测试 · 流程架构页导出');

  return lines.join('\n');
}

export function exportArchitectureHtml(svg: SVGSVGElement | null): void {
  const svgMarkup = serializeArchitectureSvg(svg);
  const html = buildArchitectureHtml(svgMarkup);
  downloadText('S2-Omini-流程架构.html', html, 'text/html;charset=utf-8');
}

export function exportArchitectureMarkdown(): void {
  downloadText(
    'S2-Omini-流程架构.md',
    buildArchitectureMarkdown(),
    'text/markdown;charset=utf-8',
  );
}

export function exportArchitectureSvg(svg: SVGSVGElement | null): void {
  const markup = serializeArchitectureSvg(svg);
  if (!markup) {
    return;
  }
  downloadText(
    'S2-Omini-流程架构.svg',
    `<?xml version="1.0" encoding="UTF-8"?>\n${markup}`,
    'image/svg+xml;charset=utf-8',
  );
}
