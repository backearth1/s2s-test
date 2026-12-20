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
  warnStroke: '#d97706',
};

interface ArchitectureDiagramProps {
  svgRef: RefObject<SVGSVGElement | null>;
  model: ArchitectureModel;
}

const CANVAS_WIDTH = 1500;
const PANEL_TOP = 140;
const CONTENT_TOP = 198;
const CARD_GAP = 12;

const PERSONA_PANEL = { x: 32, w: 400 };
const PERSONA_CARD = { x: 56, w: 352 };
const OMINI_PANEL = { x: 476, w: 544 };
const OMINI_CARD = { x: 500, w: 496 };
const VIDU_PANEL = { x: 1084, w: 384 };
const VIDU_CARD = { x: 1108, w: 336 };

const AVATAR_THUMB = { w: 80, h: 100 };
const AVATAR_CARD_HEIGHT = 156;

function charWidth(char: string): number {
  return char.charCodeAt(0) > 255 ? 1 : 0.56;
}

function wrapByWidth(value: string, maxWidth: number): string[] {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return [];
  }
  const lines: string[] = [];
  let current = '';
  let width = 0;
  for (const char of normalized) {
    const nextWidth = charWidth(char);
    if (width + nextWidth > maxWidth && current) {
      lines.push(current.trimEnd());
      current = '';
      width = 0;
      if (char === ' ') {
        continue;
      }
    }
    current += char;
    width += nextWidth;
  }
  if (current) {
    lines.push(current.trimEnd());
  }
  return lines;
}

function buildLines(lines: string[], maxWidth: number): string[] {
  return lines.flatMap((line: string) => wrapByWidth(line, maxWidth));
}

interface Stacked<T> {
  item: T;
  y: number;
  h: number;
}

function stackItems<T>(
  items: T[],
  top: number,
  gap: number,
  measure: (item: T) => number,
): Stacked<T>[] {
  const result: Stacked<T>[] = [];
  let y = top;
  items.forEach((item: T) => {
    const h = measure(item);
    result.push({ item, y, h });
    y += h + gap;
  });
  return result;
}

interface TextLayout {
  y: number;
  h: number;
  lines: string[];
}

const ArchitectureDiagram = ({ svgRef, model }: ArchitectureDiagramProps) => {
  const personaCards: {
    card: ArchitecturePersonaCard;
    layout: TextLayout;
  }[] = stackItems(
    model.personaCards,
    CONTENT_TOP,
    CARD_GAP,
    (card: ArchitecturePersonaCard): number => {
      if (card.id === 'avatar') {
        return AVATAR_CARD_HEIGHT;
      }
      return 50 + buildLines(card.lines, 28).length * 17;
    },
  ).map(({ item, y, h }) => ({
    card: item,
    layout: {
      y,
      h,
      lines: item.id === 'avatar' ? [] : buildLines(item.lines, 28),
    },
  }));

  const ominiRows: {
    row: ArchitectureOminiRow;
    layout: TextLayout;
  }[] = stackItems(
    model.ominiRows,
    CONTENT_TOP,
    CARD_GAP,
    (row: ArchitectureOminiRow): number =>
      50 + buildLines(row.lines, 40).length * 17,
  ).map(({ item, y, h }) => ({
    row: item,
    layout: {
      y,
      h,
      lines: buildLines(item.lines, 40),
    },
  }));

  const portsBoxY = CONTENT_TOP;
  const portLayouts: {
    port: ArchitectureViduPort;
    layout: TextLayout;
  }[] = stackItems(
    model.viduPanel.ports,
    portsBoxY + 42,
    10,
    (port: ArchitectureViduPort): number =>
      46 + buildLines(port.lines, 24).length * 17,
  ).map(({ item, y, h }) => ({
    port: item,
    layout: {
      y,
      h,
      lines: buildLines(item.lines, 24),
    },
  }));
  const portsContentHeight =
    portLayouts.length > 0
      ? portLayouts[portLayouts.length - 1].layout.y +
        portLayouts[portLayouts.length - 1].layout.h
      : portsBoxY + 42;
  const portsBoxH = portsContentHeight - portsBoxY + 14;

  const personaBottom =
    personaCards.length > 0
      ? personaCards[personaCards.length - 1].layout.y +
        personaCards[personaCards.length - 1].layout.h
      : CONTENT_TOP;
  const ominiBottom =
    ominiRows.length > 0
      ? ominiRows[ominiRows.length - 1].layout.y +
        ominiRows[ominiRows.length - 1].layout.h
      : CONTENT_TOP;
  const viduBottom = portsBoxY + portsBoxH;
  const panelBottom = Math.max(personaBottom, ominiBottom, viduBottom) + 24;
  const panelHeight = panelBottom - PANEL_TOP;
  const svgHeight = panelBottom + 40;

  const avatarLayout = personaCards.find(
    ({ card }: { card: ArchitecturePersonaCard }) => card.id === 'avatar',
  );
  const avatarY = avatarLayout ? avatarLayout.layout.y : CONTENT_TOP;

  const personaToOmini: { id: string; d: string }[] = [];
  const scenePersona = personaCards[0];
  const actionPersona = personaCards[1];
  const specialPersona = personaCards[2];
  const instructionsRow = ominiRows[0];
  const performRow = ominiRows[1];
  const offlineRow = ominiRows[2];
  const referenceRow = ominiRows[3];
  if (scenePersona && instructionsRow) {
    personaToOmini.push({
      id: 'voice',
      d: `M 432 ${scenePersona.layout.y + scenePersona.layout.h / 2} H 452 V ${instructionsRow.layout.y + instructionsRow.layout.h / 2} H 472`,
    });
  }
  if (actionPersona && performRow) {
    personaToOmini.push({
      id: 'action',
      d: `M 432 ${actionPersona.layout.y + actionPersona.layout.h / 2} H 452 V ${performRow.layout.y + performRow.layout.h / 2} H 472`,
    });
  }
  if (specialPersona && offlineRow) {
    personaToOmini.push({
      id: 'special-offline',
      d: `M 432 ${specialPersona.layout.y + specialPersona.layout.h / 2} H 452 V ${offlineRow.layout.y + offlineRow.layout.h / 2} H 472`,
    });
  }
  if (specialPersona && referenceRow) {
    personaToOmini.push({
      id: 'special-reference',
      d: `M 432 ${specialPersona.layout.y + specialPersona.layout.h / 2} H 452 V ${referenceRow.layout.y + referenceRow.layout.h / 2} H 472`,
    });
  }

  const ominiConnectors: { id: string; d: string }[] = [];
  ominiRows.forEach(
    (
      {
        row,
        layout,
      }: {
        row: ArchitectureOminiRow;
        layout: TextLayout;
      },
      index: number,
    ) => {
      const port = portLayouts[index];
      if (!port) {
        return;
      }
      ominiConnectors.push({
        id: row.id,
        d: `M 1020 ${layout.y + layout.h / 2} H 1052 V ${port.layout.y + port.layout.h / 2} H 1080`,
      });
    },
  );
  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${CANVAS_WIDTH} ${svgHeight}`}
      width="100%"
      role="img"
      aria-labelledby="architecture-diagram-title architecture-diagram-desc"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block', minWidth: 980, height: 'auto' }}
    >
      <title id="architecture-diagram-title">S2 + Omini 流程架构图</title>
      <desc id="architecture-diagram-desc">
        {`以 ${model.personaName} 为例：左边人设写说什么、做什么、特殊情况怎么办和形象图；中间 Omini 把业务内容装配成 instructions 与 FC tools；右边 Vidu 按人设形象渲染语音、动作和特殊内容。`}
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
        {model.avatarCoverUrl ? (
          <clipPath id="arch-persona-avatar-clip">
            <rect
              x={PERSONA_CARD.x + 18}
              y={avatarY + 38}
              width={AVATAR_THUMB.w}
              height={AVATAR_THUMB.h}
              rx={8}
            />
          </clipPath>
        ) : null}
      </defs>

      <rect x="0" y="0" width={CANVAS_WIDTH} height={svgHeight} fill={COLOR.paper} />

      <rect
        x="32"
        y="32"
        width="1436"
        height="80"
        rx="16"
        fill="#ffffff"
        stroke={COLOR.inputStroke}
        strokeWidth="1.5"
      />
      <text
        x="52"
        y="80"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize="18"
        fontWeight="700"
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
              height={48}
              rx={10}
              fill={COLOR.inputFill}
              stroke={COLOR.inputStroke}
              strokeWidth={1.1}
            />
            <text
              x={x + 16}
              y={78}
              fill={COLOR.ink}
              fontFamily={SANS_FONT}
              fontSize={13.5}
              fontWeight={650}
            >
              {input.index} {input.title}
            </text>
          </g>
        );
      })}

      <path
        d="M 750 112 L 750 136"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2}
        markerEnd="url(#arch-arrow)"
      />

      <rect
        x={PERSONA_PANEL.x}
        y={PANEL_TOP}
        width={PERSONA_PANEL.w}
        height={panelHeight}
        rx="18"
        fill="#ffffff"
        stroke={COLOR.personaStroke}
        strokeWidth="1.6"
      />
      <text
        x="56"
        y="178"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize="21"
        fontWeight="700"
      >
        {`人设 · ${model.personaName}`}
      </text>
      {personaCards.map(
        ({
          card,
          layout,
        }: {
          card: ArchitecturePersonaCard;
          layout: TextLayout;
        }) => {
          const isAvatar = card.id === 'avatar';
          const stroke = isAvatar ? COLOR.viduStroke : COLOR.personaStroke;
          return (
            <g key={card.id}>
              <rect
                x={PERSONA_CARD.x}
                y={layout.y}
                width={PERSONA_CARD.w}
                height={layout.h}
                rx={14}
                fill={isAvatar ? COLOR.viduFill : COLOR.personaFill}
                stroke={stroke}
                strokeWidth={1.5}
              />
              <text
                x={PERSONA_CARD.x + 18}
                y={layout.y + 26}
                fill={COLOR.ink}
                fontFamily={SANS_FONT}
                fontSize={15.5}
                fontWeight={650}
              >
                {card.label}
              </text>
              {isAvatar ? (
                <>
                  <rect
                    x={PERSONA_CARD.x + 18}
                    y={layout.y + 38}
                    width={AVATAR_THUMB.w}
                    height={AVATAR_THUMB.h}
                    rx={8}
                    fill="#ffffff"
                    stroke={COLOR.viduStroke}
                    strokeWidth={1.1}
                  />
                  {model.avatarCoverUrl ? (
                    <image
                      href={model.avatarCoverUrl}
                      x={PERSONA_CARD.x + 18}
                      y={layout.y + 38}
                      width={AVATAR_THUMB.w}
                      height={AVATAR_THUMB.h}
                      preserveAspectRatio="xMidYMid meet"
                      clipPath="url(#arch-persona-avatar-clip)"
                    />
                  ) : null}
                </>
              ) : (
                layout.lines.map((line: string, index: number) => (
                  <text
                    key={`${card.id}-line-${index}`}
                    x={PERSONA_CARD.x + 18}
                    y={layout.y + 48 + index * 17}
                    fill={COLOR.muted}
                    fontFamily={SANS_FONT}
                    fontSize={11.2}
                  >
                    {line}
                  </text>
                ))
              )}
            </g>
          );
        },
      )}

      {personaToOmini.map((item) => (
        <path
          key={`p2o-${item.id}`}
          d={item.d}
          fill="none"
          stroke={COLOR.personaStroke}
          strokeWidth={1.8}
          markerEnd="url(#arch-arrow-persona)"
        />
      ))}

      <rect
        x={OMINI_PANEL.x}
        y={PANEL_TOP}
        width={OMINI_PANEL.w}
        height={panelHeight}
        rx="18"
        fill={COLOR.omniFill}
        stroke={COLOR.omniStroke}
        strokeWidth="1.8"
      />
      <text
        x="500"
        y="178"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize="21"
        fontWeight="700"
      >
        Qwen-Omni Realtime（Omini）
      </text>
      {ominiRows.map(
        ({
          row,
          layout,
        }: {
          row: ArchitectureOminiRow;
          layout: TextLayout;
        }) => (
          <g key={row.id}>
            <rect
              x={OMINI_CARD.x}
              y={layout.y}
              width={OMINI_CARD.w}
              height={layout.h}
              rx={14}
              fill="#fffdf7"
              stroke={COLOR.omniStroke}
              strokeWidth={1.4}
            />
            <text
              x={OMINI_CARD.x + 18}
              y={layout.y + 27}
              fill={COLOR.ink}
              fontFamily={SANS_FONT}
              fontSize={14.5}
              fontWeight={650}
            >
              {row.title}
            </text>
            <text
              x={OMINI_CARD.x + OMINI_CARD.w - 18}
              y={layout.y + 27}
              fill={COLOR.omniStroke}
              fontFamily={MONO_FONT}
              fontSize={11}
              fontWeight={600}
              textAnchor="end"
            >
              {row.badge}
            </text>
            {layout.lines.map((line: string, index: number) => (
              <text
                key={`${row.id}-line-${index}`}
                x={OMINI_CARD.x + 18}
                y={layout.y + 52 + index * 17}
                fill={COLOR.muted}
                fontFamily={SANS_FONT}
                fontSize={11.2}
              >
                {line}
              </text>
            ))}
          </g>
        ),
      )}

      {ominiConnectors.map((item) => (
        <path
          key={`o2v-${item.id}`}
          d={item.d}
          fill="none"
          stroke={COLOR.arrow}
          strokeWidth={1.8}
          markerEnd="url(#arch-arrow)"
        />
      ))}

      <rect
        x={VIDU_PANEL.x}
        y={PANEL_TOP}
        width={VIDU_PANEL.w}
        height={panelHeight}
        rx="18"
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        strokeWidth="1.8"
      />
      <text
        x="1108"
        y="178"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize="21"
        fontWeight="700"
      >
        Vidu 数字人
      </text>

      <rect
        x={VIDU_CARD.x}
        y={portsBoxY}
        width={VIDU_CARD.w}
        height={portsBoxH}
        rx={14}
        fill="#f7fcf8"
        stroke={COLOR.viduStroke}
        strokeWidth={1.3}
      />
      <text
        x={VIDU_CARD.x + 18}
        y={portsBoxY + 28}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={14}
        fontWeight={650}
      >
        {model.viduPanel.portsTitle}
      </text>
      {portLayouts.map(
        ({
          port,
          layout,
        }: {
          port: ArchitectureViduPort;
          layout: TextLayout;
        }) => (
          <g key={port.id}>
            <rect
              x={VIDU_CARD.x + 14}
              y={layout.y}
              width={VIDU_CARD.w - 28}
              height={layout.h}
              rx={10}
              fill="#ffffff"
              stroke={COLOR.viduStroke}
              strokeWidth={1.2}
            />
            <text
              x={VIDU_CARD.x + 30}
              y={layout.y + 22}
              fill={COLOR.ink}
              fontFamily={SANS_FONT}
              fontSize={12.5}
              fontWeight={650}
            >
              {port.title}
            </text>
            {layout.lines.map((line: string, index: number) => (
              <text
                key={`${port.id}-line-${index}`}
                x={VIDU_CARD.x + 30}
                y={layout.y + 44 + index * 17}
                fill={COLOR.muted}
                fontFamily={SANS_FONT}
                fontSize={11}
              >
                {line}
              </text>
            ))}
          </g>
        ),
      )}
    </svg>
  );
};

export default ArchitectureDiagram;
