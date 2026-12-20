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
  clone.setAttribute('height', '1712');
  clone.removeAttribute('style');
  return new XMLSerializer().serializeToString(clone);
}

const MERMAID_DIAGRAM = `flowchart LR
  subgraph IN["用户输入（原始输入）"]
    direction TB
    I1["① 用户语音<br/>麦克风 → WebRTC 音频"]
    I2["② 用户文字（可选）<br/>文字提问 → 同一 Omini 会话"]
    I3["③ 可选视频<br/>摄像头帧 → WebRTC 视频轨"]
  end

  subgraph OMINI["Omini（Qwen-Omni Realtime）"]
    direction TB
    subgraph PERSONA["人设 s2s_persona（Omini 内部，不是用户输入）"]
      direction TB
      P1["人设文本 persona<br/>决定语音内容与表达"]
      P2["意图动作<br/>intentActionEnabled / intentActionDescription<br/>决定每轮对话动作"]
      P3["动作库规则 actionLibraryRules<br/>特殊动作 → 动作库随机 1 条"]
      P4["离线视频规则 offlineVideos<br/>特殊要求 → 播放完整视频"]
      P5["参考图规则 referenceImageRules<br/>特定物品 / 服装 → 参考图"]
    end
    DECIDE["Qwen-Omni 决策<br/>语音回复 + 四类 FC 调用"]
    FBRES["FC 工具结果（中间产物）<br/>function_call_output 回传 Omini<br/>不是用户输入"]
  end

  subgraph PORTS["Vidu 数字人端口"]
    direction TB
    V1["语音端口 · 24k PCM<br/>PcmFeeder → Vidu WS 音频"]
    V2["动作端口 · type=9 动作<br/>真实：从椅子上站起来转了个圈"]
    V3["动作库端口 · type=9 动作<br/>真实：跳舞 → 跟着节奏左右摇摆身体…"]
    V4["离线视频端口 · type=16 switch_avatar<br/>当前 5 条人设未配置 offlineVideos"]
    V5["参考图端口 · type=11 prompt_operation<br/>历史：参考图已生效 · 手持物品"]
  end

  V0["Vidu WebSocket 信令<br/>type=1 conn_init / 5 / 7<br/>type=9 / 11 / 12 / 16 / 104"]
  R["Vidu 数字人组件<br/>形象 / 音色 / 口型 / 动作 / 离线视频 / 参考图 / 空闲动作"]
  A["ARTC 主舞台<br/>画面 + 声音"]

  I1 --> DECIDE
  I2 --> DECIDE
  I3 --> DECIDE

  P1 --> DECIDE
  P2 --> DECIDE
  P3 --> DECIDE
  P4 --> DECIDE
  P5 --> DECIDE

  DECIDE --> V1
  DECIDE --> V2
  DECIDE --> V3
  DECIDE --> V4
  DECIDE --> V5

  V1 --> V0
  V2 --> V0
  V3 --> V0
  V4 --> V0
  V5 --> V0
  V0 --> R --> A

  V1 -. "执行后回传" .-> FBRES
  V2 -. "执行后回传" .-> FBRES
  V3 -. "执行后回传" .-> FBRES
  V4 -. "执行后回传" .-> FBRES
  V5 -. "执行后回传" .-> FBRES
  FBRES --> DECIDE`;

export function buildArchitectureHtml(svgMarkup: string): string {
  const personaCards: string = ARCHITECTURE_PERSONA_DRIVEN_PORTS.map(
    (port: ArchitecturePersonaDrivenPort) => `
      <div class="mini-card">
        <div class="mini-title">${escapeHtml(port.personaTitle)} <code>${escapeHtml(port.personaField)}</code></div>
        <div class="mini-line">${escapeHtml(port.defines)}</div>
        <div class="mini-effect">${escapeHtml(port.effect)}</div>
        <div class="mini-target">→ ${escapeHtml(port.portTitle)}（${escapeHtml(port.portType)}）</div>
      </div>`,
  ).join('');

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
          <div><dt>真实案例</dt><dd>${escapeHtml(spec.example)}</dd></div>
          <div><dt>业务逻辑</dt><dd>${escapeHtml(spec.logic)}</dd></div>
          <div><dt>Vidu 控制</dt><dd><code>${escapeHtml(spec.viduTitle)}</code> · ${escapeHtml(spec.viduLines.join('；'))}</dd></div>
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
    .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .note { margin: 0 0 14px; color: var(--muted); font-size: 13px; }
    .mini-effect { margin-top: 6px; color: var(--ink); font-size: 13px; }
    .mini-target { margin-top: 6px; color: #a65a72; font-size: 12px; font-weight: 600; }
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
      .grid-4, .grid-3, .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 620px) {
      .page { padding: 24px 16px 48px; }
      .grid-4, .grid-3, .grid-2 { grid-template-columns: 1fr; }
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

    <h2>Omini 内部的人设定义</h2>
    <p class="note">${escapeHtml(ARCHITECTURE_PERSONA_SUMMARY)}</p>
    <div class="grid grid-3">${personaCards}</div>

    <h2>用户输入</h2>
    <p class="note">Omini 只接收用户语音、用户文字和可选视频；人设定义在 Omini 内部，不是输入。FC 工具结果是 FC 执行后的中间产物，在引擎里回传 Omini，不放在输入区。</p>
    <div class="grid grid-3">${inputItems}</div>

    <h2>四类 FC 业务逻辑（真实案例）</h2>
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

  lines.push('## Omini 内部的人设定义', '', ARCHITECTURE_PERSONA_SUMMARY, '');
  ARCHITECTURE_PERSONA_DRIVEN_PORTS.forEach((port: ArchitecturePersonaDrivenPort) => {
    lines.push(
      `- **${port.personaTitle}（\`${port.personaField}\`）**：${port.defines}；${port.effect} → ${port.portTitle}（${port.portType}）`,
    );
  });
  lines.push('');

  lines.push('## 用户输入', '');
  ARCHITECTURE_INPUTS.forEach((input: ArchitectureInput) => {
    lines.push(`- **${input.index} ${input.title}**：${input.lines.join('；')}`);
  });
  lines.push('', '> Omini 只接收用户语音、用户文字和可选视频；人设定义在 Omini 内部，不是输入。FC 工具结果是 FC 执行后的中间产物，在引擎里回传 Omini，不放在输入区。', '');

  lines.push('## 四类 FC 业务逻辑（真实案例）', '');
  ARCHITECTURE_FC_SPECS.forEach((spec: ArchitectureFcSpec, index: number) => {
    lines.push(`### ${index + 1}. \`${spec.name}\``, '');
    lines.push(`- 注册条件：${spec.register}`);
    lines.push(`- 真实案例：${spec.example}`);
    lines.push(`- 业务逻辑：${spec.logic}`);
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
