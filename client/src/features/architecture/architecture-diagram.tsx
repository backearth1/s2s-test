import type { RefObject } from 'react';

import {
  ARCHITECTURE_INPUTS,
  type ArchitectureInput,
  type ArchitectureMediaItem,
  type ArchitectureModel,
  type ArchitectureNodeGroup,
  type ArchitectureOminiRow,
  type ArchitecturePersonaCard,
  type ArchitectureViduGroup,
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
};

interface ArchitectureDiagramProps {
  svgRef: RefObject<SVGSVGElement | null>;
  model: ArchitectureModel;
}

const CANVAS_WIDTH = 1500;
const PANEL_TOP = 140;
const CONTENT_TOP = 198;
const CARD_GAP = 12;
const GROUP_GAP = 8;
const LINE_HEIGHT = 17;

const PERSONA_PANEL = { x: 32, w: 400 };
const PERSONA_CARD = { x: 56, w: 352 };
const OMINI_PANEL = { x: 476, w: 544 };
const OMINI_CARD = { x: 500, w: 496 };
const VIDU_PANEL = { x: 1084, w: 384 };
const VIDU_CARD = { x: 1108, w: 336 };

const AVATAR_THUMB = { w: 80, h: 100 };
const AVATAR_CARD_HEIGHT = 156;
const MEDIA_HEIGHT = 48;
const MEDIA_GAP = 6;
const VIDEO_THUMB_WIDTH = 64;
const IMAGE_THUMB_WIDTH = 48;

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

interface MediaLayout {
  item: ArchitectureMediaItem;
  x: number;
  y: number;
  w: number;
  h: number;
  clipId: string;
}

interface GroupLayout {
  group: ArchitectureNodeGroup;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  media: MediaLayout[];
}

interface PersonaCardLayout {
  card: ArchitecturePersonaCard;
  y: number;
  h: number;
  lines: string[];
  groups: GroupLayout[];
}

interface OminiRowLayout {
  row: ArchitectureOminiRow;
  y: number;
  h: number;
  lines: string[];
  groups: GroupLayout[];
}

interface ViduPortLayout {
  port: ArchitectureViduPort;
  y: number;
  h: number;
  centerY: number;
}

interface ViduGroupLayout {
  group: ArchitectureViduGroup;
  y: number;
  h: number;
  ports: ViduPortLayout[];
  centerY: number;
}

function mediaWidth(item: ArchitectureMediaItem): number {
  return item.kind === 'video' ? VIDEO_THUMB_WIDTH : IMAGE_THUMB_WIDTH;
}

function layoutMedia(
  items: ArchitectureMediaItem[],
  startX: number,
  startY: number,
  maxWidth: number,
  prefix: string,
): { layouts: MediaLayout[]; rows: number } {
  const layouts: MediaLayout[] = [];
  let cursorX = startX;
  let cursorY = startY;
  let rows = 0;
  items.forEach((item: ArchitectureMediaItem, index: number) => {
    const w = mediaWidth(item);
    if (cursorX > startX && cursorX + w > startX + maxWidth) {
      cursorX = startX;
      cursorY += MEDIA_HEIGHT + MEDIA_GAP;
      rows += 1;
    }
    layouts.push({
      item,
      x: cursorX,
      y: cursorY,
      w,
      h: MEDIA_HEIGHT,
      clipId: `arch-media-${prefix}-${index}`,
    });
    cursorX += w + MEDIA_GAP;
  });
  return { layouts, rows: layouts.length > 0 ? rows + 1 : 0 };
}

function layoutGroups(
  groups: ArchitectureNodeGroup[],
  cardX: number,
  cardW: number,
  startY: number,
  maxTextWidth: number,
  prefix: string,
): { layouts: GroupLayout[]; height: number } {
  const groupX = cardX + 14;
  const groupW = cardW - 28;
  const mediaMaxWidth = groupW - 24;
  const layouts: GroupLayout[] = [];
  let cursorY = startY;
  groups.forEach((group: ArchitectureNodeGroup, groupIndex: number) => {
    const lines = buildLines(group.lines, maxTextWidth);
    const probe = layoutMedia(
      group.media,
      groupX + 12,
      0,
      mediaMaxWidth,
      `${prefix}-${groupIndex}`,
    );
    const mediaBlockHeight =
      probe.rows > 0
        ? 2 + probe.rows * MEDIA_HEIGHT + (probe.rows - 1) * MEDIA_GAP + 10
        : 8;
    const h = 42 + lines.length * LINE_HEIGHT + mediaBlockHeight;
    const media = layoutMedia(
      group.media,
      groupX + 12,
      cursorY + 42 + lines.length * LINE_HEIGHT + 2,
      mediaMaxWidth,
      `${prefix}-${groupIndex}`,
    ).layouts;
    layouts.push({
      group,
      x: groupX,
      y: cursorY,
      w: groupW,
      h,
      lines,
      media,
    });
    cursorY += h + GROUP_GAP;
  });
  const height =
    layouts.length > 0
      ? layouts[layouts.length - 1].y +
        layouts[layouts.length - 1].h -
        startY
      : 0;
  return { layouts, height };
}

function layoutPersonaCards(
  cards: ArchitecturePersonaCard[],
): PersonaCardLayout[] {
  const result: PersonaCardLayout[] = [];
  let cursorY = CONTENT_TOP;
  cards.forEach((card: ArchitecturePersonaCard, cardIndex: number) => {
    if (card.id === 'avatar') {
      result.push({
        card,
        y: cursorY,
        h: AVATAR_CARD_HEIGHT,
        lines: [],
        groups: [],
      });
      cursorY += AVATAR_CARD_HEIGHT + CARD_GAP;
      return;
    }
    if (card.groups.length > 0) {
      const groups = layoutGroups(
        card.groups,
        PERSONA_CARD.x,
        PERSONA_CARD.w,
        cursorY + 38,
        28,
        `p${cardIndex}`,
      );
      const h = 38 + groups.height + 12;
      result.push({ card, y: cursorY, h, lines: [], groups: groups.layouts });
      cursorY += h + CARD_GAP;
      return;
    }
    const lines = buildLines(card.lines, 28);
    const h = 50 + lines.length * LINE_HEIGHT;
    result.push({ card, y: cursorY, h, lines, groups: [] });
    cursorY += h + CARD_GAP;
  });
  return result;
}

function layoutOminiRows(rows: ArchitectureOminiRow[]): OminiRowLayout[] {
  const result: OminiRowLayout[] = [];
  let cursorY = CONTENT_TOP;
  rows.forEach((row: ArchitectureOminiRow, rowIndex: number) => {
    if (row.groups.length > 0) {
      const groups = layoutGroups(
        row.groups,
        OMINI_CARD.x,
        OMINI_CARD.w,
        cursorY + 38,
        40,
        `o${rowIndex}`,
      );
      const h = 38 + groups.height + 12;
      result.push({ row, y: cursorY, h, lines: [], groups: groups.layouts });
      cursorY += h + CARD_GAP;
      return;
    }
    const lines = buildLines(row.lines, 40);
    const h = 50 + lines.length * LINE_HEIGHT;
    result.push({ row, y: cursorY, h, lines, groups: [] });
    cursorY += h + CARD_GAP;
  });
  return result;
}

function layoutViduGroups(
  groups: ArchitectureViduGroup[],
): ViduGroupLayout[] {
  const result: ViduGroupLayout[] = [];
  let cursorY = CONTENT_TOP;
  groups.forEach((group: ArchitectureViduGroup) => {
    const ports: ViduPortLayout[] = [];
    let portY = cursorY + 36;
    group.ports.forEach((port: ArchitectureViduPort) => {
      ports.push({
        port,
        y: portY,
        h: 36,
        centerY: portY + 18,
      });
      portY += 36 + 8;
    });
    const h =
      36 + group.ports.length * 36 + (group.ports.length - 1) * 8 + 12;
    result.push({
      group,
      y: cursorY,
      h,
      ports,
      centerY: cursorY + h / 2,
    });
    cursorY += h + 12;
  });
  return result;
}

const ArchitectureDiagram = ({ svgRef, model }: ArchitectureDiagramProps) => {
  const personaLayouts = layoutPersonaCards(model.personaCards);
  const ominiLayouts = layoutOminiRows(model.ominiRows);
  const viduGroups = layoutViduGroups(model.viduPanel.groups);

  const avatarLayout = personaLayouts.find(
    (item: PersonaCardLayout) => item.card.id === 'avatar',
  );
  const avatarY = avatarLayout ? avatarLayout.y : CONTENT_TOP;

  const personaBottom =
    personaLayouts.length > 0
      ? personaLayouts[personaLayouts.length - 1].y +
        personaLayouts[personaLayouts.length - 1].h
      : CONTENT_TOP;
  const ominiBottom =
    ominiLayouts.length > 0
      ? ominiLayouts[ominiLayouts.length - 1].y +
        ominiLayouts[ominiLayouts.length - 1].h
      : CONTENT_TOP;
  const viduBottom =
    viduGroups.length > 0
      ? viduGroups[viduGroups.length - 1].y +
        viduGroups[viduGroups.length - 1].h
      : CONTENT_TOP;
  const panelBottom = Math.max(personaBottom, ominiBottom, viduBottom) + 24;
  const panelHeight = panelBottom - PANEL_TOP;
  const avatarRouteY = panelBottom + 24;
  const svgHeight = panelBottom + 60;

  const mediaLayouts = personaLayouts.flatMap((cardLayout: PersonaCardLayout) =>
    cardLayout.groups.flatMap((groupLayout: GroupLayout) =>
      groupLayout.media,
    ),
  );

  const voicePersona = personaLayouts.find(
    (item: PersonaCardLayout) => item.card.id === 'voice',
  );
  const actionPersona = personaLayouts.find(
    (item: PersonaCardLayout) => item.card.id === 'action',
  );
  const specialPersona = personaLayouts.find(
    (item: PersonaCardLayout) => item.card.id === 'special',
  );
  const instructionsRow = ominiLayouts.find(
    (item: OminiRowLayout) => item.row.id === 'instructions',
  );
  const performRow = ominiLayouts.find(
    (item: OminiRowLayout) => item.row.id === 'perform-action',
  );
  const offlineRow = ominiLayouts.find(
    (item: OminiRowLayout) => item.row.id === 'play-offline-video',
  );
  const referenceRow = ominiLayouts.find(
    (item: OminiRowLayout) => item.row.id === 'trigger-reference-image',
  );

  const personaToOmini: { id: string; d: string }[] = [];
  if (voicePersona && instructionsRow) {
    personaToOmini.push({
      id: 'voice',
      d: `M ${PERSONA_CARD.x + PERSONA_CARD.w} ${voicePersona.y + voicePersona.h / 2} H 452 V ${instructionsRow.y + instructionsRow.h / 2} H ${OMINI_PANEL.x}`,
    });
  }
  if (actionPersona && performRow) {
    personaToOmini.push({
      id: 'action',
      d: `M ${PERSONA_CARD.x + PERSONA_CARD.w} ${actionPersona.y + actionPersona.h / 2} H 452 V ${performRow.y + performRow.h / 2} H ${OMINI_PANEL.x}`,
    });
  }
  if (specialPersona && offlineRow) {
    personaToOmini.push({
      id: 'special-offline',
      d: `M ${PERSONA_CARD.x + PERSONA_CARD.w} ${specialPersona.y + specialPersona.h / 2} H 452 V ${offlineRow.y + offlineRow.h / 2} H ${OMINI_PANEL.x}`,
    });
  }
  if (specialPersona && referenceRow) {
    personaToOmini.push({
      id: 'special-reference',
      d: `M ${PERSONA_CARD.x + PERSONA_CARD.w} ${specialPersona.y + specialPersona.h / 2} H 452 V ${referenceRow.y + referenceRow.h / 2} H ${OMINI_PANEL.x}`,
    });
  }

  const findViduPort = (portId: string): ViduPortLayout | undefined =>
    viduGroups
      .flatMap((group: ViduGroupLayout) => group.ports)
      .find((item: ViduPortLayout) => item.port.id === portId);
  const actionViduGroup = viduGroups.find(
    (item: ViduGroupLayout) => item.group.id === 'action',
  );
  const voiceViduPort = findViduPort('voice');
  const offlineViduPort = findViduPort('offline-video');
  const referenceViduPort = findViduPort('reference-image');

  const ominiConnectors: { id: string; d: string; targetY: number }[] = [];
  const addConnector = (
    id: string,
    row: OminiRowLayout | undefined,
    targetY: number | undefined,
  ): void => {
    if (!row || targetY === undefined) {
      return;
    }
    ominiConnectors.push({
      id,
      targetY,
      d: `M ${OMINI_CARD.x + OMINI_CARD.w} ${row.y + row.h / 2} H 1052 V ${targetY} H ${VIDU_PANEL.x}`,
    });
  };
  addConnector('instructions', instructionsRow, voiceViduPort?.centerY);
  addConnector(
    'perform-action',
    performRow,
    actionViduGroup?.centerY,
  );
  addConnector('play-offline-video', offlineRow, offlineViduPort?.centerY);
  addConnector(
    'trigger-reference-image',
    referenceRow,
    referenceViduPort?.centerY,
  );

  const viduCenterX = VIDU_PANEL.x + VIDU_PANEL.w / 2;
  const avatarCenterY = avatarY + AVATAR_CARD_HEIGHT / 2;
  const avatarToViduPath = `M ${PERSONA_CARD.x + PERSONA_CARD.w} ${avatarCenterY} H 452 V ${avatarRouteY} H ${viduCenterX} V ${panelBottom}`;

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
        {mediaLayouts.map((layout: MediaLayout) => (
          <clipPath key={layout.clipId} id={layout.clipId}>
            <rect
              x={layout.x}
              y={layout.y}
              width={layout.w}
              height={layout.h}
              rx={7}
            />
          </clipPath>
        ))}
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
      {personaLayouts.map((cardLayout: PersonaCardLayout) => {
        const { card } = cardLayout;
        const isAvatar = card.id === 'avatar';
        const stroke = isAvatar ? COLOR.viduStroke : COLOR.personaStroke;
        return (
          <g key={card.id}>
            <rect
              x={PERSONA_CARD.x}
              y={cardLayout.y}
              width={PERSONA_CARD.w}
              height={cardLayout.h}
              rx={14}
              fill={isAvatar ? COLOR.viduFill : COLOR.personaFill}
              stroke={stroke}
              strokeWidth={1.5}
            />
            <text
              x={PERSONA_CARD.x + 18}
              y={cardLayout.y + 26}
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
                  y={cardLayout.y + 38}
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
                    y={cardLayout.y + 38}
                    width={AVATAR_THUMB.w}
                    height={AVATAR_THUMB.h}
                    preserveAspectRatio="xMidYMid meet"
                    clipPath="url(#arch-persona-avatar-clip)"
                  />
                ) : null}
              </>
            ) : null}
            {cardLayout.groups.map((groupLayout: GroupLayout) => (
              <g key={groupLayout.group.id}>
                <rect
                  x={groupLayout.x}
                  y={groupLayout.y}
                  width={groupLayout.w}
                  height={groupLayout.h}
                  rx={10}
                  fill="#fff8fb"
                  stroke={COLOR.personaStroke}
                  strokeOpacity={0.45}
                  strokeWidth={1.1}
                />
                <text
                  x={groupLayout.x + 12}
                  y={groupLayout.y + 22}
                  fill={COLOR.ink}
                  fontFamily={SANS_FONT}
                  fontSize={12.5}
                  fontWeight={650}
                >
                  {groupLayout.group.label}
                </text>
                {groupLayout.lines.map((line: string, index: number) => (
                  <text
                    key={`${groupLayout.group.id}-line-${index}`}
                    x={groupLayout.x + 12}
                    y={groupLayout.y + 42 + index * LINE_HEIGHT}
                    fill={COLOR.muted}
                    fontFamily={SANS_FONT}
                    fontSize={11}
                  >
                    {line}
                  </text>
                ))}
              </g>
            ))}
            {cardLayout.groups.length === 0 && !isAvatar
              ? cardLayout.lines.map((line: string, index: number) => (
                  <text
                    key={`${card.id}-line-${index}`}
                    x={PERSONA_CARD.x + 18}
                    y={cardLayout.y + 48 + index * LINE_HEIGHT}
                    fill={COLOR.muted}
                    fontFamily={SANS_FONT}
                    fontSize={11.2}
                  >
                    {line}
                  </text>
                ))
              : null}
          </g>
        );
      })}

      {mediaLayouts.map((layout: MediaLayout) => (
        <g key={`media-${layout.clipId}`}>
          <rect
            x={layout.x}
            y={layout.y}
            width={layout.w}
            height={layout.h}
            rx={7}
            fill="#1b2420"
            stroke={COLOR.personaStroke}
            strokeWidth={0.9}
          />
          {layout.item.thumbnailUrl ? (
            <image
              href={layout.item.thumbnailUrl}
              x={layout.x}
              y={layout.y}
              width={layout.w}
              height={layout.h}
              preserveAspectRatio="xMidYMid meet"
              clipPath={`url(#${layout.clipId})`}
            />
          ) : null}
          {layout.item.kind === 'video' && !layout.item.thumbnailUrl ? (
            <polygon
              points={`${layout.x + layout.w / 2 - 5},${layout.y + layout.h / 2 - 7} ${layout.x + layout.w / 2 - 5},${layout.y + layout.h / 2 + 7} ${layout.x + layout.w / 2 + 7},${layout.y + layout.h / 2}`}
              fill="#ffffff"
            />
          ) : null}
        </g>
      ))}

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
      {ominiLayouts.map((rowLayout: OminiRowLayout) => (
        <g key={rowLayout.row.id}>
          <rect
            x={OMINI_CARD.x}
            y={rowLayout.y}
            width={OMINI_CARD.w}
            height={rowLayout.h}
            rx={14}
            fill="#fffdf7"
            stroke={COLOR.omniStroke}
            strokeWidth={1.4}
          />
          <text
            x={OMINI_CARD.x + 18}
            y={rowLayout.y + 27}
            fill={COLOR.ink}
            fontFamily={SANS_FONT}
            fontSize={14.5}
            fontWeight={650}
          >
            {rowLayout.row.title}
          </text>
          <text
            x={OMINI_CARD.x + OMINI_CARD.w - 18}
            y={rowLayout.y + 27}
            fill={COLOR.omniStroke}
            fontFamily={MONO_FONT}
            fontSize={10.5}
            fontWeight={600}
            textAnchor="end"
          >
            {rowLayout.row.badge}
          </text>
          {rowLayout.groups.map((groupLayout: GroupLayout) => (
            <g key={groupLayout.group.id}>
              <rect
                x={groupLayout.x}
                y={groupLayout.y}
                width={groupLayout.w}
                height={groupLayout.h}
                rx={10}
                fill="#fffaf0"
                stroke={COLOR.omniStroke}
                strokeOpacity={0.4}
                strokeWidth={1.1}
              />
              <text
                x={groupLayout.x + 12}
                y={groupLayout.y + 22}
                fill={COLOR.ink}
                fontFamily={SANS_FONT}
                fontSize={12.5}
                fontWeight={650}
              >
                {groupLayout.group.label}
              </text>
              {groupLayout.lines.map((line: string, index: number) => (
                <text
                  key={`${groupLayout.group.id}-line-${index}`}
                  x={groupLayout.x + 12}
                  y={groupLayout.y + 42 + index * LINE_HEIGHT}
                  fill={COLOR.muted}
                  fontFamily={SANS_FONT}
                  fontSize={11}
                >
                  {line}
                </text>
              ))}
            </g>
          ))}
          {rowLayout.groups.length === 0
            ? rowLayout.lines.map((line: string, index: number) => (
                <text
                  key={`${rowLayout.row.id}-line-${index}`}
                  x={OMINI_CARD.x + 18}
                  y={rowLayout.y + 52 + index * LINE_HEIGHT}
                  fill={COLOR.muted}
                  fontFamily={SANS_FONT}
                  fontSize={11.2}
                >
                  {line}
                </text>
              ))
            : null}
        </g>
      ))}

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

      {viduGroups.map((groupLayout: ViduGroupLayout) => (
        <g key={groupLayout.group.id}>
          <rect
            x={VIDU_CARD.x}
            y={groupLayout.y}
            width={VIDU_CARD.w}
            height={groupLayout.h}
            rx={12}
            fill="#f7fcf8"
            stroke={COLOR.viduStroke}
            strokeWidth={1.2}
          />
          <text
            x={VIDU_CARD.x + 16}
            y={groupLayout.y + 24}
            fill={COLOR.ink}
            fontFamily={SANS_FONT}
            fontSize={12.5}
            fontWeight={650}
          >
            {groupLayout.group.label}
          </text>
          {groupLayout.ports.map((portLayout: ViduPortLayout) => (
            <g key={portLayout.port.id}>
              <rect
                x={VIDU_CARD.x + 14}
                y={portLayout.y}
                width={VIDU_CARD.w - 28}
                height={portLayout.h}
                rx={9}
                fill="#ffffff"
                stroke={COLOR.viduStroke}
                strokeWidth={1.1}
              />
              <text
                x={VIDU_CARD.x + 30}
                y={portLayout.y + 23}
                fill={COLOR.ink}
                fontFamily={SANS_FONT}
                fontSize={12.5}
                fontWeight={650}
              >
                {portLayout.port.title}
              </text>
            </g>
          ))}
        </g>
      ))}

      <path
        d={avatarToViduPath}
        fill="none"
        stroke={COLOR.viduStroke}
        strokeWidth={1.8}
        strokeDasharray="5 4"
        markerEnd="url(#arch-arrow-vidu)"
      />
      <text
        x={viduCenterX - 80}
        y={avatarRouteY - 7}
        fill={COLOR.viduStroke}
        fontFamily={SANS_FONT}
        fontSize={10.5}
        fontWeight={600}
      >
        形象图
      </text>
    </svg>
  );
};

export default ArchitectureDiagram;
