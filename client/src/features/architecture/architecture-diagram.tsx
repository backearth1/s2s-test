import type { RefObject } from 'react';

import {
  ARCHITECTURE_INPUTS,
  type ArchitectureInput,
  type ArchitectureModel,
  type ArchitectureOminiRow,
  type ArchitecturePersonaCard,
  type ArchitectureViduPort,
} from './architecture-data';

const SANS_FONT = 'Noto Sans SC, Noto Sans, sans-serif';
const MONO_FONT = 'JetBrains Mono, Noto Sans SC, monospace';

const COLOR = {
  paper: '#fbfaf6',
  ink: '#1f2a24',
  muted: '#5f6b63',
  border: '#d8d4c8',
  arrow: '#6f7b73',
  personaFill: '#fbeef2',
  personaStroke: '#a65a72',
  inputFill: '#eef6ff',
  inputStroke: '#5b86c5',
  omniFill: '#fff8ea',
  omniStroke: '#c48a1b',
  viduFill: '#e9f6ec',
  viduStroke: '#2f7d47',
  stageFill: '#e8f1f8',
  stageStroke: '#4d7b9d',
  warnStroke: '#d97706',
};

interface ArchitectureDiagramProps {
  svgRef: RefObject<SVGSVGElement | null>;
  model: ArchitectureModel;
}

function fitLine(value: string, maxWidth: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  let width = 0;
  let result = '';
  for (const char of normalized) {
    const charWidth = char.charCodeAt(0) > 255 ? 1 : 0.56;
    if (width + charWidth > maxWidth) {
      return `${result}…`;
    }
    result += char;
    width += charWidth;
  }
  return result;
}

const PERSONA_LAYOUT: Record<
  ArchitecturePersonaCard['id'],
  { y: number; h: number; target: string }
> = {
  voice: { y: 242, h: 146, target: '→ Omini' },
  action: { y: 400, h: 184, target: '→ Omini' },
  special: { y: 596, h: 150, target: '→ Omini' },
  avatar: { y: 758, h: 150, target: '→ Vidu' },
};

const OMINI_LAYOUT: Record<
  ArchitectureOminiRow['id'],
  { y: number; h: number }
> = {
  instructions: { y: 242, h: 146 },
  'perform-action': { y: 400, h: 184 },
  'special-fc': { y: 596, h: 150 },
  runtime: { y: 758, h: 150 },
};

const PersonaCard = ({ card }: { card: ArchitecturePersonaCard }) => {
  const layout = PERSONA_LAYOUT[card.id];
  const isAvatar = card.id === 'avatar';
  const stroke = isAvatar ? COLOR.viduStroke : COLOR.personaStroke;
  const exampleLines = card.example
    .split('；')
    .map((line: string) => fitLine(`例：${line}`, 26));
  const exampleStart = layout.y + 68 + card.lines.length * 19 + 8;

  return (
    <g>
      <rect
        x={56}
        y={layout.y}
        width={352}
        height={layout.h}
        rx={14}
        fill={isAvatar ? COLOR.viduFill : COLOR.personaFill}
        stroke={stroke}
        strokeWidth={1.5}
      />
      <text
        x={74}
        y={layout.y + 27}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15.5}
        fontWeight={650}
      >
        {card.label}
      </text>
      <text
        x={390}
        y={layout.y + 27}
        fill={stroke}
        fontFamily={SANS_FONT}
        fontSize={11}
        fontWeight={600}
        textAnchor="end"
      >
        {layout.target}
      </text>
      <text
        x={74}
        y={layout.y + 47}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={11.5}
      >
        {card.title}
      </text>
      {card.lines.map((line: string, index: number) => (
        <text
          key={`${card.id}-line-${index}`}
          x={74}
          y={layout.y + 68 + index * 19}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={11.8}
        >
          {line}
        </text>
      ))}
      {exampleLines.map((line: string, index: number) => (
        <text
          key={`${card.id}-example-${index}`}
          x={74}
          y={exampleStart + index * 19}
          fill={COLOR.warnStroke}
          fontFamily={SANS_FONT}
          fontSize={11.2}
          fontWeight={600}
        >
          {line}
        </text>
      ))}
    </g>
  );
};

const OminiRow = ({ row }: { row: ArchitectureOminiRow }) => {
  const layout = OMINI_LAYOUT[row.id];
  const exampleStart = layout.y + 52 + row.lines.length * 19 + 10;

  return (
    <g>
      <rect
        x={500}
        y={layout.y}
        width={496}
        height={layout.h}
        rx={14}
        fill="#fffdf7"
        stroke={COLOR.omniStroke}
        strokeWidth={1.4}
      />
      <text
        x={518}
        y={layout.y + 28}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={14.5}
        fontWeight={650}
      >
        {row.title}
      </text>
      <text
        x={978}
        y={layout.y + 28}
        fill={COLOR.omniStroke}
        fontFamily={MONO_FONT}
        fontSize={11}
        fontWeight={600}
        textAnchor="end"
      >
        {row.badge}
      </text>
      {row.lines.map((line: string, index: number) => (
        <text
          key={`${row.id}-line-${index}`}
          x={518}
          y={layout.y + 52 + index * 19}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={11.8}
        >
          {line}
        </text>
      ))}
      {row.examples.map((line: string, index: number) => (
        <text
          key={`${row.id}-example-${index}`}
          x={518}
          y={exampleStart + index * 19}
          fill={COLOR.warnStroke}
          fontFamily={SANS_FONT}
          fontSize={11.2}
          fontWeight={600}
        >
          {fitLine(`例：${line}`, 38)}
        </text>
      ))}
    </g>
  );
};

const ViduPortCard = ({
  port,
  y,
}: {
  port: ArchitectureViduPort;
  y: number;
}) => (
  <g>
    <rect
      x={1122}
      y={y}
      width={308}
      height={84}
      rx={10}
      fill="#ffffff"
      stroke={COLOR.viduStroke}
      strokeWidth={1.2}
    />
    <text
      x={1138}
      y={y + 24}
      fill={COLOR.ink}
      fontFamily={SANS_FONT}
      fontSize={12.5}
      fontWeight={650}
    >
      {port.title}
    </text>
    <text
      x={1138}
      y={y + 44}
      fill={COLOR.muted}
      fontFamily={SANS_FONT}
      fontSize={11.5}
    >
      {port.detail}
    </text>
    <text
      x={1138}
      y={y + 66}
      fill={COLOR.warnStroke}
      fontFamily={SANS_FONT}
      fontSize={11}
      fontWeight={600}
    >
      {fitLine(port.example, 24.5)}
    </text>
  </g>
);

const ArchitectureDiagram = ({ svgRef, model }: ArchitectureDiagramProps) => {
  const viduPanel = model.viduPanel;
  const voiceCenter = PERSONA_LAYOUT.voice.y + PERSONA_LAYOUT.voice.h / 2;
  const actionCenter = PERSONA_LAYOUT.action.y + PERSONA_LAYOUT.action.h / 2;
  const specialCenter = PERSONA_LAYOUT.special.y + PERSONA_LAYOUT.special.h / 2;
  const portYs = [430, 526, 622];

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1500 1020"
      width="100%"
      role="img"
      aria-labelledby="architecture-diagram-title architecture-diagram-desc"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block', minWidth: 980, height: 'auto' }}
    >
      <title id="architecture-diagram-title">S2 + Omini 流程架构图</title>
      <desc id="architecture-diagram-desc">
        {`以 ${model.personaName} 为例：左边人设写说什么、做什么、何时变化和形象图；中间 Omini 把业务内容装配成 instructions 与 FC tools；右边 Vidu 按人设形象渲染语音、动作和特殊内容。`}
      </desc>

      <defs>
        <marker
          id="arch-arrow"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={COLOR.arrow} />
        </marker>
        <marker
          id="arch-arrow-persona"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={COLOR.personaStroke} />
        </marker>
        <marker
          id="arch-arrow-vidu"
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill={COLOR.viduStroke} />
        </marker>
      </defs>

      <rect x="0" y="0" width="1500" height="1020" fill={COLOR.paper} />

      <rect
        x="32"
        y="32"
        width="1436"
        height="96"
        rx="16"
        fill="#ffffff"
        stroke={COLOR.inputStroke}
        strokeWidth={1.5}
      />
      <text
        x="52"
        y="84"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={18}
        fontWeight={700}
      >
        用户输入
      </text>
      {ARCHITECTURE_INPUTS.map((input: ArchitectureInput, index: number) => {
        const x = 190 + index * 420;
        return (
          <g key={input.title}>
            <rect
              x={x}
              y={48}
              width={400}
              height={60}
              rx={10}
              fill={COLOR.inputFill}
              stroke={COLOR.inputStroke}
              strokeWidth={1.1}
            />
            <text
              x={x + 16}
              y={74}
              fill={COLOR.ink}
              fontFamily={SANS_FONT}
              fontSize={13.5}
              fontWeight={650}
            >
              {input.index} {input.title}
            </text>
            <text
              x={x + 16}
              y={94}
              fill={COLOR.muted}
              fontFamily={SANS_FONT}
              fontSize={11.2}
            >
              {input.detail}
            </text>
          </g>
        );
      })}

      <path
        d="M 750 128 L 750 156"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2}
        markerEnd="url(#arch-arrow)"
      />

      <rect
        x="32"
        y="160"
        width="400"
        height="800"
        rx="18"
        fill="#ffffff"
        stroke={COLOR.personaStroke}
        strokeWidth={1.6}
      />
      <text
        x="56"
        y="198"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={21}
        fontWeight={700}
      >
        {`人设 · ${model.personaName}`}
      </text>
      <text
        x="56"
        y="222"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={11.5}
      >
        只写业务内容，Omini 再装配成 instructions + tools
      </text>
      {model.personaCards.map((card: ArchitecturePersonaCard) => (
        <PersonaCard key={card.id} card={card} />
      ))}

      <path
        d={`M 432 ${voiceCenter} L 472 ${voiceCenter}`}
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow-persona)"
      />
      <path
        d={`M 432 ${actionCenter} L 472 ${actionCenter}`}
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow-persona)"
      />
      <path
        d={`M 432 ${specialCenter} L 472 ${specialCenter}`}
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow-persona)"
      />

      <rect
        x="476"
        y="160"
        width="544"
        height="800"
        rx="18"
        fill={COLOR.omniFill}
        stroke={COLOR.omniStroke}
        strokeWidth={1.8}
      />
      <text
        x="500"
        y="198"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={21}
        fontWeight={700}
      >
        Qwen-Omni Realtime（Omini）
      </text>
      <text
        x="500"
        y="222"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={11.5}
      >
        把人设装配成 instructions + tools，在运行时完成 FC 调用
      </text>
      {model.ominiRows.map((row: ArchitectureOminiRow) => (
        <OminiRow key={row.id} row={row} />
      ))}

      <path
        d={`M 1020 ${voiceCenter} L 1080 ${voiceCenter}`}
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d={`M 1020 ${actionCenter} L 1080 ${actionCenter}`}
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d={`M 1020 ${specialCenter} L 1080 ${specialCenter}`}
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow)"
      />
      <text
        x={1052}
        y={voiceCenter - 8}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={10.2}
        textAnchor="middle"
      >
        语音
      </text>
      <text
        x={1052}
        y={actionCenter - 8}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={10.2}
        textAnchor="middle"
      >
        动作
      </text>
      <text
        x={1052}
        y={specialCenter - 8}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={10.2}
        textAnchor="middle"
      >
        变化
      </text>

      <rect
        x="1084"
        y="160"
        width="384"
        height="800"
        rx="18"
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        strokeWidth={1.8}
      />
      <text
        x="1108"
        y="198"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={21}
        fontWeight={700}
      >
        Vidu 数字人
      </text>
      <text
        x="1108"
        y="222"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={11.5}
      >
        按人设形象渲染
      </text>

      <rect
        x="1108"
        y="242"
        width="336"
        height="132"
        rx={14}
        fill="#ffffff"
        stroke={COLOR.viduStroke}
        strokeWidth={1.3}
      />
      <text
        x={1126}
        y={270}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15}
        fontWeight={650}
      >
        {viduPanel.imageTitle}
      </text>
      {viduPanel.imageLines.map((line: string, index: number) => (
        <text
          key={line}
          x={1126}
          y={294 + index * 21}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={11.6}
        >
          {line}
        </text>
      ))}
      <text
        x={1126}
        y={350}
        fill={COLOR.warnStroke}
        fontFamily={SANS_FONT}
        fontSize={11}
        fontWeight={600}
      >
          {fitLine(viduPanel.imageExample, 27)}
      </text>

      <path
        d="M 1276 374 L 1276 384"
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.5}
        markerEnd="url(#arch-arrow-vidu)"
      />

      <rect
        x="1108"
        y="386"
        width="336"
        height="330"
        rx={14}
        fill="#f7fcf8"
        stroke={COLOR.viduStroke}
        strokeWidth={1.3}
      />
      <text
        x={1126}
        y={414}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={14}
        fontWeight={650}
      >
        {viduPanel.portsTitle}
      </text>
      {viduPanel.ports.map((port: ArchitectureViduPort, index: number) => (
        <ViduPortCard key={port.id} port={port} y={portYs[index]} />
      ))}

      <path
        d="M 1276 716 L 1276 726"
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.5}
        markerEnd="url(#arch-arrow-vidu)"
      />

      <rect
        x="1108"
        y="728"
        width="336"
        height="100"
        rx={14}
        fill={COLOR.stageFill}
        stroke={COLOR.stageStroke}
        strokeWidth={1.3}
      />
      <text
        x={1126}
        y={756}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={14.5}
        fontWeight={650}
      >
        {viduPanel.stageTitle}
      </text>
      <text
        x={1126}
        y={780}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={11.6}
      >
        {viduPanel.stageLine}
      </text>
      <text
        x={1126}
        y={804}
        fill={COLOR.warnStroke}
        fontFamily={SANS_FONT}
        fontSize={11}
        fontWeight={600}
      >
          {fitLine(viduPanel.stageExample, 27)}
      </text>

      <rect
        x="1108"
        y="840"
        width="336"
        height="108"
        rx={14}
        fill="#fffdf7"
        stroke={COLOR.border}
        strokeWidth={1.2}
      />
      <text
        x={1126}
        y={868}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={13.5}
        fontWeight={650}
      >
        {viduPanel.timingNote}
      </text>
      {viduPanel.timingLines.map((line: string, index: number) => (
        <text
          key={line}
          x={1126}
          y={892 + index * 20}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={11.5}
        >
          {line}
        </text>
      ))}
      <text
        x={1126}
        y={936}
        fill={COLOR.warnStroke}
        fontFamily={SANS_FONT}
        fontSize={11}
        fontWeight={600}
      >
        {viduPanel.timingExample}
      </text>

      <path
        d="M 232 908 L 232 990 L 1268 990 L 1268 964"
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.7}
        strokeDasharray="6 5"
        markerEnd="url(#arch-arrow-vidu)"
      />
      <text
        x={760}
        y={982}
        fill={COLOR.viduStroke}
        fontFamily={SANS_FONT}
        fontSize={11.2}
        fontWeight={600}
        textAnchor="middle"
      >
        形象图只给 Vidu 渲染，不进 Omini
      </text>
    </svg>
  );
};

export default ArchitectureDiagram;
