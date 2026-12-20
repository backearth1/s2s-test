import {
  ARCHITECTURE_FC_SPECS,
  ARCHITECTURE_MECHANISMS,
  ARCHITECTURE_OMINI_ROWS,
  ARCHITECTURE_PERSONA_CARDS,
  ARCHITECTURE_STARTUP_STEPS,
  ARCHITECTURE_SUBTITLE,
  ARCHITECTURE_TITLE,
  ARCHITECTURE_VIDU_MESSAGE_TYPES,
  type ArchitectureFcSpec,
  type ArchitectureMechanism,
  type ArchitectureOminiRow,
  type ArchitecturePersonaCard,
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
  clone.setAttribute('height', '1020');
  clone.removeAttribute('style');
  return new XMLSerializer().serializeToString(clone);
}

const MERMAID_DIAGRAM = `flowchart TB
  subgraph INPUT["用户输入"]
    direction TB
    I1["① 说话<br/>麦克风实时收音"]
    I2["② 打字<br/>文字提问进同一会话"]
    I3["③ 摄像头（可选）<br/>默认关闭，可中途打开"]
  end

  subgraph PERSONA["人设 · L2-Nancy（只写业务内容）"]
    direction TB
    P1["说什么 · 人设文本<br/>站在卧室、面向镜头、简短爱撒娇"]
    P2["做什么 · 动作描述 + 动作库<br/>普通回复回正面站立 / 要求跳舞随机 1 条"]
    P3["何时变化 · 特殊规则<br/>离线视频 / 参考图（Nancy 未配置）"]
    A1["形象图 ss8<br/>只交给 Vidu，不进 Omini"]
  end

  subgraph OMINI["Omini（instructions + FC 实现）"]
    direction TB
    O1["instructions ← 人设文本<br/>例：用户问“在干嘛” → 撒娇回应"]
    O2["perform_action · 每轮 1 次<br/>intent=动作描述 / library=动作库随机<br/>例：用户说“跳个舞” → 随机跳舞动作"]
    O3["特殊 FC · 配了规则才注册<br/>play_offline_video → type16<br/>trigger_reference_image → type11"]
  end

  subgraph VIDU["Vidu 数字人"]
    direction TB
    V1["形象图 · ss8"]
    V2["数字人端口<br/>语音 PCM / type9 动作<br/>type16 离线视频 / type11 参考图"]
    V3["ARTC 主舞台<br/>画面 + 声音"]
  end

  I1 --> O1
  I2 --> O1
  I3 --> O1
  P1 --> O1
  P2 --> O2
  P3 --> O3
  A1 -. "不进 Omini" .-> V1
  O1 --> V2
  O2 --> V2
  O3 --> V2
  V1 --> V2
  V2 --> V3`;

export function buildArchitectureHtml(svgMarkup: string): string {
  const personaCards: string = ARCHITECTURE_PERSONA_CARDS.map(
    (card: ArchitecturePersonaCard) => `
      <div class="mini-card">
        <div class="mini-head">
          <div class="mini-title">${escapeHtml(card.label)} · ${escapeHtml(card.title)}</div>
          <span class="tag">${escapeHtml(card.target)}</span>
        </div>
        ${card.lines.map((line: string) => `<div class="mini-line">· ${escapeHtml(line)}</div>`).join('')}
        <div class="example">例：${escapeHtml(card.example)}</div>
        <p class="note-line">${escapeHtml(card.note)}</p>
      </div>`,
  ).join('');

  const ominiCards: string = ARCHITECTURE_OMINI_ROWS.map(
    (row: ArchitectureOminiRow) => `
      <div class="mini-card">
        <div class="mini-head">
          <div class="mini-title"><code>${escapeHtml(row.title)}</code></div>
          <span class="tag flow">${escapeHtml(row.badge)}</span>
        </div>
        ${row.lines.map((line: string) => `<div class="mini-line">· ${escapeHtml(line)}</div>`).join('')}
        <div class="example">${row.examples.map((example: string) => `例：${escapeHtml(example)}`).join('<br/>')}</div>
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
          <div><dt>何时出现</dt><dd>${escapeHtml(spec.when)}</dd></div>
          <div><dt>例子</dt><dd>${escapeHtml(spec.example)}</dd></div>
          <div><dt>规则</dt><dd>${escapeHtml(spec.logic)}</dd></div>
          <div><dt>数字人收到</dt><dd><code>${escapeHtml(spec.viduTitle)}</code> · ${escapeHtml(spec.viduLines.join('；'))}</dd></div>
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
    .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .note { margin: 0 0 14px; color: var(--muted); font-size: 13px; }
    .mini-card, .mechanism-card, .fc-card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
    }
    .mini-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
    .mini-title, .mechanism-title { font-weight: 650; margin-bottom: 6px; }
    .tag {
      display: inline-block;
      border: 1px solid rgba(196, 138, 27, 0.35);
      background: rgba(196, 138, 27, 0.12);
      color: var(--amber);
      border-radius: 6px;
      padding: 2px 8px;
      font-size: 12px;
    }
    .tag.flow {
      border-color: rgba(129, 87, 194, 0.35);
      background: rgba(129, 87, 194, 0.1);
      color: var(--violet);
    }
    .mini-line { color: var(--muted); font-size: 13px; }
    .example {
      margin-top: 10px;
      padding: 8px 10px;
      border: 1px solid rgba(196, 138, 27, 0.25);
      background: rgba(196, 138, 27, 0.1);
      border-radius: 6px;
      color: var(--amber);
      font-size: 12px;
    }
    .note-line { margin: 10px 0 0; color: var(--muted); font-size: 13px; }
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
      .grid-3, .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 620px) {
      .page { padding: 24px 16px 48px; }
      .grid-3, .grid-2 { grid-template-columns: 1fr; }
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

    <h2>人设只写业务内容：L2-Nancy</h2>
    <p class="note">说什么、做什么、何时变化都用大白话写；形象图也在这里，但它只交给 Vidu，不写进 Omini。</p>
    <div class="grid grid-2">${personaCards}</div>

    <h2>Omini 里怎么实现</h2>
    <p class="note">Omini 负责人设到 instructions 与 FC tools 的装配：instruction 决定说什么，perform_action 决定每轮做什么，特殊规则命中时再调用对应 FC。</p>
    <div class="grid grid-2">${ominiCards}</div>

    <h2>三个动作 FC 怎么分工</h2>
    <p class="note">动作 FC 每轮固定存在；离线视频和参考图只有人设配置了对应规则才出现。三者可以同轮叠加，互不占用。</p>
    <div class="grid grid-2">${fcCards}</div>

    <h2>关键点</h2>
    <div class="grid grid-3">${mechanismCards}</div>

    <h2>启动顺序</h2>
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

  lines.push('## 人设只写业务内容：L2-Nancy', '');
  lines.push('说什么、做什么、何时变化都用大白话写；形象图也在这里，但它只交给 Vidu，不写进 Omini。', '');
  ARCHITECTURE_PERSONA_CARDS.forEach((card: ArchitecturePersonaCard) => {
    lines.push(`### ${card.label} · ${card.title}`, '');
    lines.push(`- 去向：${card.target}`);
    card.lines.forEach((line: string) => lines.push(`- ${line}`));
    lines.push(`- 例：${card.example}`);
    lines.push(`- ${card.note}`, '');
  });

  lines.push('## Omini 里怎么实现', '');
  lines.push('Omini 负责人设到 instructions 与 FC tools 的装配：instruction 决定说什么，perform_action 决定每轮做什么，特殊规则命中时再调用对应 FC。', '');
  ARCHITECTURE_OMINI_ROWS.forEach((row: ArchitectureOminiRow) => {
    lines.push(`### ${row.title}（${row.badge}）`, '');
    row.lines.forEach((line: string) => lines.push(`- ${line}`));
    row.examples.forEach((example: string) => lines.push(`- 例：${example}`));
    lines.push('');
  });

  lines.push('## 三个动作 FC 怎么分工', '');
  lines.push('动作 FC 每轮固定存在；离线视频和参考图只有人设配置了对应规则才出现。三者可以同轮叠加，互不占用。', '');
  ARCHITECTURE_FC_SPECS.forEach((spec: ArchitectureFcSpec, index: number) => {
    lines.push(`### ${index + 1}. \`${spec.name}\``, '');
    lines.push(`- 何时出现：${spec.when}`);
    lines.push(`- 例子：${spec.example}`);
    lines.push(`- 规则：${spec.logic}`);
    lines.push(`- 数字人收到：\`${spec.viduTitle}\` — ${spec.viduLines.join('；')}`, '');
  });

  lines.push('## 关键点', '');
  ARCHITECTURE_MECHANISMS.forEach((item: ArchitectureMechanism) => {
    lines.push(`- **${item.title}**：${item.detail}`);
  });
  lines.push('');

  lines.push('## 启动顺序', '');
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
