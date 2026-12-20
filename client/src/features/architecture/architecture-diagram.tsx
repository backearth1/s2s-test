import type { RefObject } from 'react';

import {
  ARCHITECTURE_INPUTS,
  ARCHITECTURE_OMINI_ROWS,
  ARCHITECTURE_PERSONA_CARDS,
  ARCHITECTURE_SCENARIO,
  ARCHITECTURE_VIDU_PANEL,
  type ArchitectureFlowRow,
  type ArchitectureInput,
  type ArchitecturePersonaCard,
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
}

const PERSONA_LAYOUT: Record<
  ArchitecturePersonaCard['id'],
  { x: number; w: number; target: string }
> = {
  voice: { x: 444, w: 220, target: '→ Omini 语音' },
  action: { x: 680, w: 220, target: '→ perform_action' },
  rules: { x: 916, w: 228, target: '→ library 分支' },
  avatar: { x: 1196, w: 248, target: '→ Vidu 形象' },
};

const OMINI_ROW_LAYOUT: Record<
  ArchitectureFlowRow['id'],
  { y: number; h: number; linesY: number }
> = {
  voice: { y: 442, h: 104, linesY: 496 },
  action: { y: 562, h: 172, linesY: 616 },
  special: { y: 750, h: 96, linesY: 804 },
};

const PersonaCard = ({
  card,
}: {
  card: ArchitecturePersonaCard;
}) => {
  const layout = PERSONA_LAYOUT[card.id];
  const isAvatar = card.id === 'avatar';
  const fill = isAvatar ? COLOR.viduFill : COLOR.personaFill;
  const stroke = isAvatar ? COLOR.viduStroke : COLOR.personaStroke;

  return (
    <g>
      <rect
        x={layout.x}
        y={106}
        width={layout.w}
        height={178}
        rx={14}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.6}
      />
      <text
        x={layout.x + 18}
        y={133}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15.5}
        fontWeight={650}
      >
        {card.label}
      </text>
      <text
        x={layout.x + 18}
        y={153}
        fill={stroke}
        fontFamily={MONO_FONT}
        fontSize={10.5}
        fontWeight={600}
      >
        {card.field}
      </text>
      {isAvatar ? (
        <g stroke={stroke} strokeWidth={1.4} fill="none">
          <rect x={layout.x + layout.w - 42} y={116} width={24} height={28} rx={4} />
          <circle cx={layout.x + layout.w - 30} cy={127} r={4.5} />
          <path d={`M ${layout.x + layout.w - 38} 139 Q ${layout.x + layout.w - 30} 131 ${layout.x + layout.w - 22} 139`} />
        </g>
      ) : null}
      {card.lines.map((line: string, index: number) => (
        <text
          key={`${card.id}-${index}`}
          x={layout.x + 18}
          y={181 + index * 20}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={12.3}
        >
          {line}
        </text>
      ))}
      <text
        x={layout.x + 18}
        y={262}
        fill={stroke}
        fontFamily={SANS_FONT}
        fontSize={11.5}
        fontWeight={600}
      >
        {layout.target}
      </text>
    </g>
  );
};

const OminiRow = ({ row }: { row: ArchitectureFlowRow }) => {
  const layout = OMINI_ROW_LAYOUT[row.id];
  return (
    <g>
      <rect
        x={56}
        y={layout.y}
        width={972}
        height={layout.h}
        rx={14}
        fill={COLOR.personaFill}
        stroke={COLOR.personaStroke}
        strokeWidth={1.5}
      />
      <text
        x={76}
        y={layout.y + 29}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15.5}
        fontWeight={650}
      >
        {row.title}
      </text>
      <text
        x={1008}
        y={layout.y + 29}
        fill={COLOR.personaStroke}
        fontFamily={MONO_FONT}
        fontSize={11.5}
        fontWeight={600}
        textAnchor="end"
      >
        {row.badge}
      </text>
      {row.lines.map((line: string, index: number) => (
        <text
          key={`${row.id}-${index}`}
          x={76}
          y={layout.linesY + index * 21}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={12.8}
        >
          {line}
        </text>
      ))}
    </g>
  );
};

const ArchitectureDiagram = ({ svgRef }: ArchitectureDiagramProps) => {
  const voiceRow = OMINI_ROW_LAYOUT.voice;
  const actionRow = OMINI_ROW_LAYOUT.action;
  const specialRow = OMINI_ROW_LAYOUT.special;
  const voiceCenter = voiceRow.y + voiceRow.h / 2;
  const actionCenter = actionRow.y + actionRow.h / 2;
  const specialCenter = specialRow.y + specialRow.h / 2;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1500 1050"
      width="100%"
      role="img"
      aria-labelledby="architecture-diagram-title architecture-diagram-desc"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block', minWidth: 980, height: 'auto' }}
    >
      <title id="architecture-diagram-title">S2 + Omini 流程架构图</title>
      <desc id="architecture-diagram-desc">
        以 L2-Nancy 为例：人设文本决定 Omini 说什么，动作描述和动作库规则决定每轮做什么，特殊规则决定何时播放离线视频或下发参考图；形象图只交给 Vidu 渲染，不写进 Omini。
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

      <rect x="0" y="0" width="1500" height="1050" fill={COLOR.paper} />

      <rect
        x="32"
        y="32"
        width="368"
        height="272"
        rx="18"
        fill="#ffffff"
        stroke={COLOR.inputStroke}
        strokeWidth={1.6}
      />
      <text
        x="52"
        y="68"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={20}
        fontWeight={700}
      >
        用户输入
      </text>
      {ARCHITECTURE_INPUTS.map((input: ArchitectureInput, index: number) => {
        const y = 88 + index * 60;
        return (
          <g key={input.title}>
            <rect
              x={52}
              y={y}
              width={328}
              height={50}
              rx={10}
              fill={COLOR.inputFill}
              stroke={COLOR.inputStroke}
              strokeWidth={1.2}
            />
            <text
              x={68}
              y={y + 21}
              fill={COLOR.ink}
              fontFamily={SANS_FONT}
              fontSize={14}
              fontWeight={650}
            >
              {input.index} {input.title}
            </text>
            <text
              x={68}
              y={y + 39}
              fill={COLOR.muted}
              fontFamily={SANS_FONT}
              fontSize={11.5}
            >
              {input.detail}
            </text>
          </g>
        );
      })}

      <rect
        x="420"
        y="32"
        width="1048"
        height="272"
        rx="18"
        fill="#ffffff"
        stroke={COLOR.personaStroke}
        strokeWidth={1.6}
      />
      <text
        x="444"
        y="68"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={20}
        fontWeight={700}
      >
        开播前配置 · 人设 L2-Nancy
      </text>
      <text
        x="444"
        y="88"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.3}
      >
        同一份人设：文本 / 动作 / 规则进入 Omini，形象图直接交给 Vidu
      </text>
      {ARCHITECTURE_PERSONA_CARDS.map((card: ArchitecturePersonaCard) => (
        <PersonaCard key={card.id} card={card} />
      ))}

      <path
        d="M 554 284 L 554 352"
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow-persona)"
      />
      <path
        d="M 790 284 L 790 352"
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow-persona)"
      />
      <path
        d="M 1030 284 L 1030 352"
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow-persona)"
      />
      <path
        d="M 1320 284 L 1320 352"
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow-vidu)"
      />
      <text
        x={1332}
        y={326}
        fill={COLOR.viduStroke}
        fontFamily={SANS_FONT}
        fontSize={11.5}
        fontWeight={600}
      >
        不进 Omini
      </text>

      <path
        d="M 216 304 L 216 352"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2}
        markerEnd="url(#arch-arrow)"
      />

      <rect
        x="32"
        y="360"
        width="1020"
        height="650"
        rx="20"
        fill={COLOR.omniFill}
        stroke={COLOR.omniStroke}
        strokeWidth={2}
      />
      <text
        x="56"
        y="398"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={22}
        fontWeight={700}
      >
        Qwen-Omni Realtime（Omini）
      </text>
      <text
        x="56"
        y="422"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.5}
      >
        同一份人设，分别决定说什么 / 做什么 / 何时变化
      </text>

      {ARCHITECTURE_OMINI_ROWS.map((row: ArchitectureFlowRow) => (
        <OminiRow key={row.id} row={row} />
      ))}

      <rect
        x={56}
        y={862}
        width={972}
        height={124}
        rx={14}
        fill="#fffdf7"
        stroke={COLOR.border}
        strokeWidth={1.4}
      />
      <text
        x={76}
        y={890}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={14.5}
        fontWeight={650}
      >
        {ARCHITECTURE_SCENARIO.title}
      </text>
      {ARCHITECTURE_SCENARIO.steps.map((step, index: number) => (
        <text
          key={step.label}
          x={76}
          y={916 + index * 23}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={12.6}
        >
          <tspan fill={COLOR.personaStroke} fontWeight={600}>
            {step.label}：
          </tspan>
          {step.detail}
        </text>
      ))}

      <rect
        x="1128"
        y="360"
        width="340"
        height="650"
        rx="20"
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        strokeWidth={2}
      />
      <text
        x="1152"
        y="398"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={22}
        fontWeight={700}
      >
        Vidu 数字人
      </text>
      <text
        x="1152"
        y="422"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.5}
      >
        按人设形象渲染
      </text>

      <rect
        x="1152"
        y="442"
        width="292"
        height="92"
        rx={14}
        fill="#ffffff"
        stroke={COLOR.viduStroke}
        strokeWidth={1.4}
      />
      <text
        x="1170"
        y="470"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15}
        fontWeight={650}
      >
        {ARCHITECTURE_VIDU_PANEL.imageTitle}
      </text>
      {ARCHITECTURE_VIDU_PANEL.imageLines.map((line: string, index: number) => (
        <text
          key={line}
          x="1170"
          y={496 + index * 21}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={12.2}
        >
          {line}
        </text>
      ))}

      <path
        d="M 1298 534 L 1298 546"
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.6}
        markerEnd="url(#arch-arrow-vidu)"
      />

      <rect
        x="1152"
        y="550"
        width="292"
        height="172"
        rx={14}
        fill="#ffffff"
        stroke={COLOR.viduStroke}
        strokeWidth={1.4}
      />
      <text
        x="1170"
        y="578"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15}
        fontWeight={650}
      >
        {ARCHITECTURE_VIDU_PANEL.renderTitle}
      </text>
      {ARCHITECTURE_VIDU_PANEL.renderLines.map((line: string, index: number) => (
        <text
          key={line}
          x="1170"
          y={604 + index * 21}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={12.2}
        >
          {line}
        </text>
      ))}

      <path
        d="M 1298 722 L 1298 734"
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.6}
        markerEnd="url(#arch-arrow-vidu)"
      />

      <rect
        x="1152"
        y="738"
        width="292"
        height="108"
        rx={14}
        fill={COLOR.stageFill}
        stroke={COLOR.stageStroke}
        strokeWidth={1.5}
      />
      <text
        x="1170"
        y="766"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15}
        fontWeight={650}
      >
        {ARCHITECTURE_VIDU_PANEL.stageTitle}
      </text>
      <text
        x="1170"
        y="794"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.2}
      >
        浏览器播放画面 + 声音
      </text>
      <text
        x="1170"
        y="816"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.2}
      >
        {ARCHITECTURE_VIDU_PANEL.stageLine}
      </text>

      <rect
        x="1152"
        y="862"
        width="292"
        height="124"
        rx={14}
        fill="#fffdf7"
        stroke={COLOR.border}
        strokeWidth={1.3}
      />
      <text
        x="1170"
        y="890"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={13.5}
        fontWeight={650}
      >
        {ARCHITECTURE_VIDU_PANEL.timingNote}
      </text>
      {ARCHITECTURE_VIDU_PANEL.timingLines.map((line: string, index: number) => (
        <text
          key={line}
          x="1170"
          y={916 + index * 22}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={12.2}
        >
          {line}
        </text>
      ))}

      <path
        d={`M 1052 ${voiceCenter} L 1122 ${voiceCenter}`}
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d={`M 1052 ${actionCenter} L 1122 ${actionCenter}`}
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d={`M 1052 ${specialCenter} L 1122 ${specialCenter}`}
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        markerEnd="url(#arch-arrow)"
      />
      <text
        x={1090}
        y={voiceCenter - 8}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={10.5}
        textAnchor="middle"
      >
        语音
      </text>
      <text
        x={1090}
        y={actionCenter - 8}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={10.5}
        textAnchor="middle"
      >
        动作
      </text>
      <text
        x={1090}
        y={specialCenter - 8}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={10.5}
        textAnchor="middle"
      >
        变化
      </text>
    </svg>
  );
};

export default ArchitectureDiagram;
