import {
  ARCHITECTURE_FC_SPECS,
  ARCHITECTURE_INPUTS,
  ARCHITECTURE_MECHANISMS,
  ARCHITECTURE_PERSONA_FIELDS,
  ARCHITECTURE_PERSONA_SUMMARY,
  ARCHITECTURE_STARTUP_STEPS,
  ARCHITECTURE_SUBTITLE,
  ARCHITECTURE_TITLE,
  ARCHITECTURE_VIDU_MESSAGE_TYPES,
  type ArchitectureFcSpec,
  type ArchitectureInput,
  type ArchitectureMechanism,
  type ArchitecturePersonaField,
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
  clone.setAttribute('height', '1925');
  clone.removeAttribute('style');
  return new XMLSerializer().serializeToString(clone);
}

const MERMAID_DIAGRAM = `flowchart LR
  subgraph PERSONA["人设 s2s_persona（配置源，不是用户输入）"]
    direction TB
    P1["身份与形象<br/>avatarId / voice / minimaxVoiceId"]
    P2["人设文本<br/>persona"]
    P3["意图动作<br/>intentActionEnabled / intentActionDescription"]
    P4["触发规则<br/>offlineVideos / actionLibraryRules / referenceImageRules"]
    P5["空闲动作<br/>idleMotions"]
  end

  subgraph IN["Omini 输入（原始输入与会话上下文）"]
    direction TB
    I1["① 系统指令（来自人设）<br/>persona + 行为规则 + 已注册 FC schema"]
    I2["② 用户语音（原始输入）<br/>麦克风 → WebRTC 音频"]
    I3["③ 可选视频（原始输入）<br/>摄像头帧 → WebRTC 视频轨"]
  end

  O["Qwen-Omni Realtime<br/>VAD / ASR / 理解 / 生成 / FC 决策"]

  subgraph OUT["Omini 输出"]
    direction TB
    O1["语音输出<br/>24k PCM"]
    O3["function_call 输出"]
  end

  subgraph ENG["浏览器 S2S Engine<br/>动作类 FC 每轮只生效 1 个"]
    direction TB
    FEED["PcmFeeder<br/>48B/ms 音频喂流"]
    LOCK{"动作类 FC<br/>turnActionTriggered？"}
    SKIP["跳过该 FC<br/>返回 skipped"]
    DISPATCH["按 FC name 分发"]
    Q1["动作队列<br/>等首帧音频或首段文本"]
    Q3["动作队列<br/>等首帧音频或首段文本"]
    IMM["立即下发<br/>清空待发动作"]
    RAND["随机选动作<br/>从动作库取一条"]
    IMG["随机选图<br/>取 data URI<br/>等 type=12 / type=104"]
    FB["回传 function_call_output<br/>中间产物，不是用户输入<br/>未播报时才 response.create"]
  end

  subgraph FCS["四类 FC（当前项目真实案例）"]
    direction TB
    F1["perform_action<br/>真实会话 sit：从椅子上站起来转了个圈"]
    F2["play_offline_video<br/>当前 5 条人设未配置 offlineVideos"]
    F3["trigger_action_library<br/>真实会话 L2-Nancy：跳舞 → 跟着节奏左右摇摆身体…"]
    F4["trigger_reference_image<br/>历史记录 ss4：参考图已生效 · 手持物品"]
  end

  subgraph VD["Vidu 控制"]
    direction TB
    V1["type=9 动作<br/>content='从椅子上站起来转了个圈'"]
    V2["type=16 switch_avatar<br/>avatar_id + switch_videos:[签名 URL]"]
    V3["type=9 动作<br/>content='跟着节奏左右摇摆身体，双臂自然摆动，面带微笑'"]
    V4["type=11 prompt_operation<br/>kind='object' · op_type='switch'<br/>user_text='拿起并展示参考图中的物品'<br/>仅 S3"]
  end

  V0["Vidu WebSocket 信令<br/>type=1 conn_init / 5 / 7<br/>type=9 / 11 / 12 / 16 / 104"]
  R["Vidu 数字人组件<br/>形象 / 音色 / 口型 / 动作 / 离线视频 / 参考图 / 空闲动作"]
  A["ARTC 主舞台<br/>画面 + 声音"]

  P2 --> I1
  P3 --> F1
  P4 --> F2
  P4 --> F3
  P4 --> F4
  P1 --> V0
  P5 --> V0
  I1 --> O
  I2 --> O
  I3 --> O

  O --> O1 --> FEED --> V0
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
  FB --> O`;

export function buildArchitectureHtml(svgMarkup: string): string {
  const personaCards: string = ARCHITECTURE_PERSONA_FIELDS.map(
    (field: ArchitecturePersonaField) => `
      <div class="mini-card">
        <div class="mini-title">${escapeHtml(field.title)}</div>
        ${field.lines.map((line: string) => `<div class="mini-line"><code>${escapeHtml(line)}</code></div>`).join('')}
        <div class="mini-target">${escapeHtml(field.target)}</div>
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

    <h2>人设定义与流程关系</h2>
    <p class="note">${escapeHtml(ARCHITECTURE_PERSONA_SUMMARY)}</p>
    <div class="grid grid-3">${personaCards}</div>

    <h2>Omini 输入</h2>
    <p class="note">原始输入只有用户语音与可选视频；系统指令来自人设。FC 工具结果是 FC 执行后的中间产物，在引擎里回传 Omini，不放在输入区。</p>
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

  lines.push('## 人设定义与流程关系', '', ARCHITECTURE_PERSONA_SUMMARY, '');
  ARCHITECTURE_PERSONA_FIELDS.forEach((field: ArchitecturePersonaField) => {
    lines.push(`- **${field.title}**：${field.lines.join('；')} ${field.target}`);
  });
  lines.push('');

  lines.push('## Omini 输入', '');
  ARCHITECTURE_INPUTS.forEach((input: ArchitectureInput) => {
    lines.push(`- **${input.index} ${input.title}**：${input.lines.join('；')}`);
  });
  lines.push('', '> 原始输入只有用户语音与可选视频；系统指令来自人设。FC 工具结果是 FC 执行后的中间产物，在引擎里回传 Omini，不放在输入区。', '');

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
