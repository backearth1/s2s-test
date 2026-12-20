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

const PERSONA_AVATAR_HEIGHT = 284;
const VIDU_IMAGE_HEIGHT = 244;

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

function buildExampleLines(examples: string[], maxWidth: number): string[] {
  const lines: string[] = [];
  examples.forEach((example: string) => {
    const parts = example
      .split('；')
      .map((part: string) => part.trim())
      .filter(Boolean);
    parts.forEach((part: string) => {
      const wrapped = wrapByWidth(part, maxWidth - 2);
      wrapped.forEach((line: string, index: number) => {
        lines.push(index === 0 ? `例：${line}` : line);
      });
    });
  });
  return lines;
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

interface PersonaCardLayout {
  y: number;
  h: number;
  exampleLines: string[];
}

interface OminiRowLayout {
  y: number;
  h: number;
  exampleLines: string[];
}

interface ViduPortLayout {
  y: number;
  h: number;
  exampleLines: string[];
}

const ArchitectureDiagram = ({ svgRef, model }: ArchitectureDiagramProps) => {
  const personaCards: { card: ArchitecturePersonaCard; layout: PersonaCardLayout }[] =
    stackItems(
      model.personaCards,
      CONTENT_TOP,
      CARD_GAP,
      (card: ArchitecturePersonaCard): number => {
        if (card.id === 'avatar') {
          return PERSONA_AVATAR_HEIGHT;
        }
        const exampleLines = buildExampleLines([card.example], 26);
        return 51 + exampleLines.length * 17;
      },
    ).map(({ item, y, h }) => ({
      card: item,
      layout: {
        y,
        h,
        exampleLines:
          item.id === 'avatar' ? [] : buildExampleLines([item.example], 26),
      },
    }));

  const ominiRows: { row: ArchitectureOminiRow; layout: OminiRowLayout }[] =
    stackItems(
      model.ominiRows,
      CONTENT_TOP,
      CARD_GAP,
      (row: ArchitectureOminiRow): number =>
        52 + buildExampleLines(row.examples, 38).length * 17,
    ).map(({ item, y, h }) => ({
      row: item,
      layout: {
        y,
        h,
        exampleLines: buildExampleLines(item.examples, 38),
      },
    }));

  const viduImageLayout = { y: CONTENT_TOP, h: VIDU_IMAGE_HEIGHT };
  const portsBoxY = viduImageLayout.y + viduImageLayout.h + 18;
  const portLayouts: { port: ArchitectureViduPort; layout: ViduPortLayout }[] =
    stackItems(
      model.viduPanel.ports,
      portsBoxY + 42,
      10,
      (port: ArchitectureViduPort): number =>
        48 + buildExampleLines([port.example], 24).length * 17,
    ).map(({ item, y, h }) => ({
      port: item,
      layout: {
        y,
        h,
        exampleLines: buildExampleLines([item.example], 24),
      },
    }));
  const portsContentHeight =
    portLayouts.length > 0
      ? portLayouts[portLayouts.length - 1].layout.y +
        portLayouts[portLayouts.length - 1].layout.h
      : portsBoxY + 42;
  const portsBoxH = portsContentHeight - portsBoxY + 14;
  const stageY = portsBoxY + portsBoxH + 18;
  const stageExampleLines = buildExampleLines(
    [model.viduPanel.stageExample],
    26,
  );
  const stageH = 56 + stageExampleLines.length * 17;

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
  const viduBottom = stageY + stageH;
  const panelBottom = Math.max(personaBottom, ominiBottom, viduBottom) + 24;
  const panelHeight = panelBottom - PANEL_TOP;
  const svgHeight = panelBottom + 80;

  const avatarLayout = personaCards.find(
    ({ card }: { card: ArchitecturePersonaCard }) => card.id === 'avatar',
  );
  const personaAvatarY = avatarLayout ? avatarLayout.layout.y : CONTENT_TOP;
  const avatarBottom = avatarLayout
    ? avatarLayout.layout.y + avatarLayout.layout.h
    : CONTENT_TOP;
  const pathY = panelBottom + 28;
  const viduStageCenterX = VIDU_CARD.x + VIDU_CARD.w / 2;

  const personaConnectors: { id: string; d: string }[] = personaCards
    .slice(0, 3)
    .flatMap(({ card, layout }, index) => {
      const target = ominiRows[index];
      if (!target) {
        return [];
      }
      const fromY = layout.y + layout.h / 2;
      const toY = target.layout.y + target.layout.h / 2;
      return [
        {
          id: card.id as string,
          d: `M 432 ${fromY} H 452 V ${toY} H 472`,
        },
      ];
    });

  const ominiConnectors = ominiRows.slice(0, 3).map(({ row, layout }) => ({
    id: row.id,
    y: layout.y + layout.h / 2,
  }));
  const connectorLabels = ['语音', '动作', '特殊'];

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
        {model.avatarCoverUrl ? (
          <>
            <clipPath id="arch-persona-avatar-clip">
              <rect
                x={PERSONA_CARD.x + 16}
                y={personaAvatarY + 14}
                width={PERSONA_CARD.w - 32}
                height={PERSONA_AVATAR_HEIGHT - 28}
                rx={10}
              />
            </clipPath>
            <clipPath id="arch-vidu-image-clip">
              <rect
                x={VIDU_CARD.x + 16}
                y={viduImageLayout.y + 12}
                width={VIDU_CARD.w - 32}
                height={VIDU_IMAGE_HEIGHT - 24}
                rx={10}
              />
            </clipPath>
          </>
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
          layout: PersonaCardLayout;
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
              {isAvatar ? (
                model.avatarCoverUrl ? (
                  <image
                    href={model.avatarCoverUrl}
                    x={PERSONA_CARD.x + 16}
                    y={layout.y + 14}
                    width={PERSONA_CARD.w - 32}
                    height={PERSONA_AVATAR_HEIGHT - 28}
                    preserveAspectRatio="xMidYMid meet"
                    clipPath="url(#arch-persona-avatar-clip)"
                  />
                ) : null
              ) : (
                <>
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
                  {layout.exampleLines.map((line: string, index: number) => (
                    <text
                      key={`${card.id}-example-${index}`}
                      x={PERSONA_CARD.x + 18}
                      y={layout.y + 52 + index * 17}
                      fill={COLOR.warnStroke}
                      fontFamily={SANS_FONT}
                      fontSize={11.2}
                      fontWeight={600}
                    >
                      {line}
                    </text>
                  ))}
                </>
              )}
            </g>
          );
        },
      )}

      {personaConnectors.map((connector) => (
        <path
          key={`p2o-${connector.id}`}
          d={connector.d}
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
          layout: OminiRowLayout;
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
            {layout.exampleLines.map((line: string, index: number) => (
              <text
                key={`${row.id}-example-${index}`}
                x={OMINI_CARD.x + 18}
                y={layout.y + 54 + index * 17}
                fill={COLOR.warnStroke}
                fontFamily={SANS_FONT}
                fontSize={11.2}
                fontWeight={600}
              >
                {line}
              </text>
            ))}
          </g>
        ),
      )}

      {ominiConnectors.map((connector, index) => (
        <g key={`o2v-${connector.id}`}>
          <path
            d={`M 1020 ${connector.y} H 1080`}
            fill="none"
            stroke={COLOR.arrow}
            strokeWidth={1.8}
            markerEnd="url(#arch-arrow)"
          />
          <text
            x={1052}
            y={connector.y - 8}
            fill={COLOR.muted}
            fontFamily={SANS_FONT}
            fontSize={10.2}
            textAnchor="middle"
          >
            {connectorLabels[index]}
          </text>
        </g>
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
        y={viduImageLayout.y}
        width={VIDU_CARD.w}
        height={viduImageLayout.h}
        rx={14}
        fill="#ffffff"
        stroke={COLOR.viduStroke}
        strokeWidth={1.3}
      />
      {model.avatarCoverUrl ? (
        <image
          href={model.avatarCoverUrl}
          x={VIDU_CARD.x + 16}
          y={viduImageLayout.y + 12}
          width={VIDU_CARD.w - 32}
          height={VIDU_IMAGE_HEIGHT - 24}
          preserveAspectRatio="xMidYMid meet"
          clipPath="url(#arch-vidu-image-clip)"
        />
      ) : null}

      <path
        d={`M 1276 ${viduImageLayout.y + viduImageLayout.h} L 1276 ${portsBoxY}`}
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.5}
        markerEnd="url(#arch-arrow-vidu)"
      />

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
          layout: ViduPortLayout;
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
            {layout.exampleLines.map((line: string, index: number) => (
              <text
                key={`${port.id}-example-${index}`}
                x={VIDU_CARD.x + 30}
                y={layout.y + 46 + index * 17}
                fill={COLOR.warnStroke}
                fontFamily={SANS_FONT}
                fontSize={11}
                fontWeight={600}
              >
                {line}
              </text>
            ))}
          </g>
        ),
      )}

      <path
        d={`M 1276 ${portsBoxY + portsBoxH} L 1276 ${stageY}`}
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.5}
        markerEnd="url(#arch-arrow-vidu)"
      />

      <rect
        x={VIDU_CARD.x}
        y={stageY}
        width={VIDU_CARD.w}
        height={stageH}
        rx={14}
        fill={COLOR.stageFill}
        stroke={COLOR.stageStroke}
        strokeWidth={1.3}
      />
      <text
        x={VIDU_CARD.x + 18}
        y={stageY + 28}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={14.5}
        fontWeight={650}
      >
        {model.viduPanel.stageTitle}
      </text>
      {stageExampleLines.map((line: string, index: number) => (
        <text
          key={`stage-example-${index}`}
          x={VIDU_CARD.x + 18}
          y={stageY + 54 + index * 17}
          fill={COLOR.warnStroke}
          fontFamily={SANS_FONT}
          fontSize={11}
          fontWeight={600}
        >
          {line}
        </text>
      ))}

      <path
        d={`M ${PERSONA_CARD.x + PERSONA_CARD.w / 2} ${avatarBottom} L ${PERSONA_CARD.x + PERSONA_CARD.w / 2} ${pathY} L ${viduStageCenterX} ${pathY} L ${viduStageCenterX} ${stageY + stageH}`}
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.7}
        strokeDasharray="6 5"
        markerEnd="url(#arch-arrow-vidu)"
      />
    </svg>
  );
};

export default ArchitectureDiagram;
