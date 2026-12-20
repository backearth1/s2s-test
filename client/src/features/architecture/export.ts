import {
  ARCHITECTURE_REPO_URL,
  ARCHITECTURE_TITLE,
  type ArchitectureFcSpec,
  type ArchitectureMechanism,
  type ArchitectureMediaItem,
  type ArchitectureModel,
  type ArchitectureNodeGroup,
  type ArchitectureOminiRow,
  type ArchitecturePersonaCard,
  type ArchitectureViduGroup,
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

function mermaidText(value: string): string {
  return value.replace(/"/g, "'").replace(/\n/g, ' ');
}

function cardSummary(card: ArchitecturePersonaCard): string {
  if (card.groups.length > 0) {
    return card.groups
      .map(
        (group: ArchitectureNodeGroup) =>
          `${group.label}：${group.lines.join(' / ')}`,
      )
      .join(' / ');
  }
  return card.lines.join(' / ');
}

function rowSummary(row: ArchitectureOminiRow): string {
  if (row.groups.length > 0) {
    return row.groups
      .map(
        (group: ArchitectureNodeGroup) =>
          `${group.label}：${group.lines.join(' / ')}`,
      )
      .join(' / ');
  }
  return row.lines.join(' / ');
}

function mediaThumbsHtml(items: ArchitectureMediaItem[]): string {
  if (items.length === 0) {
    return '';
  }
  return `<div class="thumb-row">${items
    .map((item: ArchitectureMediaItem) => {
      const src = item.thumbnailUrl ?? (item.kind === 'image' ? item.url : '');
      const alt =
        item.kind === 'video'
          ? `离线视频 ${item.label}`
          : `参考图 ${item.label}`;
      if (!src) {
        return `<span class="media-thumb placeholder">视频</span>`;
      }
      return `<img class="media-thumb ${item.kind}" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" />`;
    })
    .join('')}</div>`;
}

function groupBlocksHtml(groups: ArchitectureNodeGroup[]): string {
  return groups
    .map(
      (group: ArchitectureNodeGroup) => `
        <div class="group-box">
          <div class="group-title">${escapeHtml(group.label)}</div>
          ${group.lines.map((line: string) => `<div class="mini-line">· ${escapeHtml(line)}</div>`).join('')}
          ${mediaThumbsHtml(group.media)}
        </div>`,
    )
    .join('');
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
  const viewBox = svg.getAttribute('viewBox')?.trim().split(/\s+/);
  const height = viewBox && viewBox.length === 4 ? viewBox[3] : '1020';
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '1500');
  clone.setAttribute('height', height);
  clone.removeAttribute('style');
  return new XMLSerializer().serializeToString(clone);
}

function buildMermaidDiagram(model: ArchitectureModel): string {
  const personaNodes: string = model.personaCards
    .map((card: ArchitecturePersonaCard, index: number) =>
      card.id === 'avatar'
        ? `    P${index + 1}["${mermaidText(card.label)}"]`
        : `    P${index + 1}["${mermaidText(card.label)}<br/>${mermaidText(cardSummary(card))}"]`,
    )
    .join('\n');
  const ominiNodes: string = model.ominiRows
    .map(
      (row: ArchitectureOminiRow, index: number) =>
        `    O${index + 1}["${mermaidText(row.title)}<br/>${mermaidText(row.badge)}<br/>${mermaidText(rowSummary(row))}"]`,
    )
    .join('\n');
  const ports: string = model.viduPanel.groups
    .map(
      (group: ArchitectureViduGroup) =>
        `${mermaidText(group.label)}：${group.ports.map((port) => mermaidText(port.title)).join(' / ')}`,
    )
    .join(' / ');

  return `flowchart TB
  subgraph INPUT["用户输入"]
    direction TB
    I1["① 说话"]
    I2["② 打字"]
    I3["③ 摄像头（可选）"]
  end

  subgraph PERSONA["人设 · ${mermaidText(model.personaName)}"]
    direction TB
${personaNodes}
  end

  subgraph OMINI["Omini"]
    direction TB
${ominiNodes}
  end

  subgraph VIDU["Vidu 数字人"]
    direction TB
    V1["${ports}"]
  end

  I1 --> O1
  I2 --> O1
  I3 --> O1
  P1 --> O1
  P2 --> O2
  P3 --> O3
  P3 --> O4
  P4 -.->|形象图| V1
  O1 --> V1
  O2 --> V1
  O3 --> V1
  O4 --> V1`;
}

export function buildArchitectureHtml(
  svgMarkup: string,
  model: ArchitectureModel,
): string {
  const personaCards: string = model.personaCards
    .map((card: ArchitecturePersonaCard) =>
      card.id === 'avatar'
        ? `<div class="mini-card">
        <div class="mini-title">${escapeHtml(card.label)}</div>
        ${
          model.avatarCoverUrl
            ? `<img class="thumb" src="${escapeHtml(model.avatarCoverUrl)}" alt="${escapeHtml(model.personaName)} 的形象" />`
            : ''
        }
      </div>`
        : `
      <div class="mini-card">
        <div class="mini-head">
          <div class="mini-title">${escapeHtml(card.label)}</div>
        </div>
        ${card.groups.length > 0 ? groupBlocksHtml(card.groups) : card.lines.map((line: string) => `<div class="mini-line">${escapeHtml(line)}</div>`).join('')}
      </div>`,
    )
    .join('');

  const ominiCards: string = model.ominiRows.map(
    (row: ArchitectureOminiRow) => `
      <div class="mini-card">
        <div class="mini-head">
          <div class="mini-title"><code>${escapeHtml(row.title)}</code></div>
          <span class="tag flow">${escapeHtml(row.badge)}</span>
        </div>
        ${row.groups.length > 0 ? groupBlocksHtml(row.groups) : row.lines.map((line: string) => `<div class="mini-line">· ${escapeHtml(line)}</div>`).join('')}
      </div>`,
  ).join('');

  const fcCards: string = model.fcSpecs.map(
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

  const mechanismCards: string = model.mechanisms.map(
    (item: ArchitectureMechanism) => `
      <div class="mechanism-card">
        <div class="mechanism-title">${escapeHtml(item.title)}</div>
        <p>${escapeHtml(item.detail)}</p>
      </div>`,
  ).join('');

  const startupSteps: string = model.startupSteps.map(
    (step: string, index: number) => `
      <div class="step">
        <span class="step-index">${index + 1}</span>
        <span>${escapeHtml(step)}</span>
      </div>`,
  ).join('');

  const messageRows: string = model.viduMessageTypes.map(
    (item: ViduMessageType) => `
      <tr>
        <td><code>type=${escapeHtml(item.type)}</code></td>
        <td>${escapeHtml(item.label)}</td>
        <td>${escapeHtml(item.detail)}</td>
      </tr>`,
  ).join('');

  const missingNote: string =
    model.missingFields.length > 0
      ? `<p class="missing">当前人设缺少：${escapeHtml(model.missingFields.join('、'))}。补充人设后导出内容会自动更新。</p>`
      : '';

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
    .missing {
      margin: 0 0 14px;
      padding: 10px 12px;
      border: 1px solid rgba(196, 138, 27, 0.35);
      background: rgba(196, 138, 27, 0.1);
      border-radius: 8px;
      color: var(--amber);
      font-size: 13px;
    }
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
    .thumb { display: block; width: 80px; height: 100px; margin-top: 10px; object-fit: contain; border: 1px solid var(--border); border-radius: 8px; background: #fff; }
    .mini-line { color: var(--muted); font-size: 13px; word-break: break-word; }
    .group-box { margin-top: 10px; padding: 10px 12px; border: 1px solid rgba(166, 90, 114, 0.25); border-radius: 8px; background: rgba(251, 238, 242, 0.35); }
    .group-title { margin-bottom: 4px; font-size: 13px; font-weight: 650; }
    .thumb-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .media-thumb { display: block; height: 48px; border: 1px solid var(--border); border-radius: 7px; background: #111814; object-fit: contain; }
    .media-thumb.video { width: 64px; }
    .media-thumb.image { width: 48px; background: #fff; object-fit: cover; }
    .media-thumb.placeholder { display: inline-flex; width: 64px; align-items: center; justify-content: center; color: var(--muted); font-size: 11px; }
    .source-text {
      margin-top: 8px;
      color: var(--ink);
      font-size: 13px;
      white-space: pre-wrap;
      word-break: break-word;
    }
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
      <p class="subtitle">${escapeHtml(model.subtitle)}</p>
      <p class="note">数据来自人设库「${escapeHtml(model.personaName)}」，更新于 ${escapeHtml(model.personaUpdatedAt)}。</p>
      <p class="note">GitHub 仓库：<a href="${escapeHtml(ARCHITECTURE_REPO_URL)}">${escapeHtml(ARCHITECTURE_REPO_URL)}</a></p>
    </header>

    <h2>交互流程图</h2>
    <div class="diagram">${svgMarkup}</div>
    ${missingNote}

    <h2>人设只写业务内容：${escapeHtml(model.personaName)}</h2>
    <p class="note">说什么、做什么、特殊情况怎么办都直接取人设库配置；形象图只展示图片预览。</p>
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

    <footer>由 S2S测试 · 流程架构页导出 · <a href="${escapeHtml(ARCHITECTURE_REPO_URL)}">GitHub 仓库</a></footer>
  </main>
</body>
</html>`;
}

export function buildArchitectureMarkdown(model: ArchitectureModel): string {
  const lines: string[] = [];
  lines.push(`# ${ARCHITECTURE_TITLE}`, '', model.subtitle, '');
  lines.push(
    `> 数据来自人设库「${model.personaName}」，更新于 ${model.personaUpdatedAt}。`,
    `> GitHub 仓库：${ARCHITECTURE_REPO_URL}`,
    '',
  );
  if (model.missingFields.length > 0) {
    lines.push(
      `> 当前人设缺少：${model.missingFields.join('、')}。补充人设后导出内容会自动更新。`,
      '',
    );
  }
  lines.push(
    '## 交互流程图',
    '',
    `${MARKDOWN_FENCE}mermaid`,
    buildMermaidDiagram(model),
    MARKDOWN_FENCE,
    '',
  );

  lines.push(`## 人设只写业务内容：${model.personaName}`, '');
  lines.push('说什么、做什么、特殊情况怎么办都直接取人设库配置；形象图只展示图片预览。', '');
  model.personaCards.forEach((card: ArchitecturePersonaCard) => {
    lines.push(`### ${card.label}`, '');
    if (card.id === 'avatar') {
      if (model.avatarCoverUrl) {
        lines.push(`![${model.personaName} 的形象](${model.avatarCoverUrl})`, '');
      }
      return;
    }
    if (card.groups.length > 0) {
      card.groups.forEach((group: ArchitectureNodeGroup) => {
        lines.push(`#### ${group.label}`, '');
        group.lines.forEach((line: string) => lines.push(`- ${line}`));
        group.media.forEach((item: ArchitectureMediaItem) => {
          if (item.kind === 'video') {
            lines.push(
              item.thumbnailUrl
                ? `- 离线视频：${item.label}`
                : `- 离线视频：[${item.label}](${item.url})`,
            );
          } else if (item.thumbnailUrl ?? item.url) {
            lines.push(
              `- ![参考图 ${item.label}](${item.thumbnailUrl ?? item.url})`,
            );
          }
        });
        lines.push('');
      });
      return;
    }
    card.lines.forEach((line: string) => lines.push(`- ${line}`));
    lines.push('');
  });

  lines.push('## Omini 里怎么实现', '');
  lines.push('Omini 负责人设到 instructions 与 FC tools 的装配：instruction 决定说什么，perform_action 决定每轮做什么，特殊规则命中时再调用对应 FC。', '');
  model.ominiRows.forEach((row: ArchitectureOminiRow) => {
    lines.push(`### ${row.title}（${row.badge}）`, '');
    if (row.groups.length > 0) {
      row.groups.forEach((group: ArchitectureNodeGroup) => {
        lines.push(`#### ${group.label}`, '');
        group.lines.forEach((line: string) => lines.push(`- ${line}`));
        lines.push('');
      });
      return;
    }
    row.lines.forEach((line: string) => lines.push(`- ${line}`));
    lines.push('');
  });

  lines.push('## 三个动作 FC 怎么分工', '');
  lines.push('动作 FC 每轮固定存在；离线视频和参考图只有人设配置了对应规则才出现。三者可以同轮叠加，互不占用。', '');
  model.fcSpecs.forEach((spec: ArchitectureFcSpec, index: number) => {
    lines.push(`### ${index + 1}. \`${spec.name}\``, '');
    lines.push(`- 何时出现：${spec.when}`);
    lines.push(`- 例子：${spec.example}`);
    lines.push(`- 规则：${spec.logic}`);
    lines.push(`- 数字人收到：\`${spec.viduTitle}\` — ${spec.viduLines.join('；')}`, '');
  });

  lines.push('## 关键点', '');
  model.mechanisms.forEach((item: ArchitectureMechanism) => {
    lines.push(`- **${item.title}**：${item.detail}`);
  });
  lines.push('');

  lines.push('## 启动顺序', '');
  lines.push(model.startupSteps.map((step: string, index: number) => `${index + 1}. ${step}`).join('\n'), '');

  lines.push('## Vidu 消息类型', '', '| 类型 | 名称 | 说明 |', '|---|---|---|');
  model.viduMessageTypes.forEach((item: ViduMessageType) => {
    lines.push(`| \`type=${item.type}\` | ${item.label} | ${item.detail} |`);
  });
  lines.push('', '---', '', `由 S2S测试 · 流程架构页导出 · [GitHub 仓库](${ARCHITECTURE_REPO_URL})`);

  return lines.join('\n');
}

export function exportArchitectureHtml(
  svg: SVGSVGElement | null,
  model: ArchitectureModel,
): void {
  const svgMarkup = serializeArchitectureSvg(svg);
  const html = buildArchitectureHtml(svgMarkup, model);
  downloadText('S2-Omini-流程架构.html', html, 'text/html;charset=utf-8');
}

export function exportArchitectureMarkdown(model: ArchitectureModel): void {
  downloadText(
    'S2-Omini-流程架构.md',
    buildArchitectureMarkdown(model),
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
