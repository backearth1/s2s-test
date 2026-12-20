import type { RefObject } from 'react';

import {
  ARCHITECTURE_INPUTS,
  ARCHITECTURE_PERSONA_DRIVEN_PORTS,
  type ArchitectureInput,
  type ArchitecturePersonaDrivenPort,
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
  outputFill: '#fff7e8',
  outputStroke: '#c48a1b',
  fcFill: '#f4ecff',
  fcStroke: '#8157c2',
  engineFill: '#f1f5f0',
  engineStroke: '#4c7a52',
  viduFill: '#e9f6ec',
  viduStroke: '#2f7d47',
  stageFill: '#e8f1f8',
  stageStroke: '#4d7b9d',
  warnFill: '#fff3e0',
  warnStroke: '#d97706',
};

interface NodeBoxProps {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  lines?: string[];
  fill: string;
  stroke: string;
  titleSize?: number;
  lineSize?: number;
  mono?: boolean;
}

const NodeBox = ({
  x,
  y,
  w,
  h,
  title,
  lines = [],
  fill,
  stroke,
  titleSize = 20,
  lineSize = 15,
  mono = false,
}: NodeBoxProps) => {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={14}
        fill={fill}
        stroke={stroke}
        strokeWidth={1.8}
      />
      <text
        x={x + 20}
        y={y + 31}
        fill={COLOR.ink}
        fontFamily={mono ? MONO_FONT : SANS_FONT}
        fontSize={titleSize}
        fontWeight={650}
      >
        {title}
      </text>
      {lines.map((line: string, index: number) => (
        <text
          key={`${title}-${index}`}
          x={x + 20}
          y={y + 57 + index * 21}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={lineSize}
        >
          {line}
        </text>
      ))}
    </g>
  );
};

interface PortCardProps {
  x: number;
  y: number;
  port: ArchitecturePersonaDrivenPort;
}

const PortCard = ({ x, y, port }: PortCardProps) => (
  <g>
    <rect
      x={x}
      y={y}
      width={410}
      height={140}
      rx={14}
      fill={COLOR.viduFill}
      stroke={COLOR.viduStroke}
      strokeWidth={1.8}
    />
    <text
      x={x + 18}
      y={y + 28}
      fill={COLOR.ink}
      fontFamily={SANS_FONT}
      fontSize={15.5}
      fontWeight={650}
    >
      {port.portTitle}
    </text>
    <text
      x={x + 18}
      y={y + 50}
      fill={COLOR.viduStroke}
      fontFamily={MONO_FONT}
      fontSize={12.5}
      fontWeight={600}
    >
      {port.portType}
    </text>
    {port.portLines.map((line: string, index: number) => (
      <text
        key={`${port.id}-line-${index}`}
        x={x + 18}
        y={y + 72 + index * 20}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.5}
      >
        {line}
      </text>
    ))}
    <text
      x={x + 18}
      y={y + 118}
      fill={COLOR.warnStroke}
      fontFamily={SANS_FONT}
      fontSize={12}
      fontWeight={600}
    >
      {port.realCase}
    </text>
  </g>
);

interface ArchitectureDiagramProps {
  svgRef: RefObject<SVGSVGElement | null>;
}

const ArchitectureDiagram = ({ svgRef }: ArchitectureDiagramProps) => {
  const inputXs: number[] = [48, 520, 992];
  const rowYs: number[] = [374, 532, 690, 848];
  const rowCenters: number[] = rowYs.map((y: number) => y + 70);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1500 1570"
      width="100%"
      role="img"
      aria-labelledby="architecture-diagram-title architecture-diagram-desc"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block', minWidth: 980, height: 'auto' }}
    >
      <title id="architecture-diagram-title">S2 + Omini 流程架构图</title>
      <desc id="architecture-diagram-desc">
        用户输入进入 Omini；人设定义写在 Omini 内部，人设文本决定语音内容，动作 FC perform_action 每轮必须且只能调用一次（intent 生成动作 / library 随机动作库），离线视频与参考图规则独立触发；三类 FC 互不互斥，可同轮同时下发到 Vidu 不同端口。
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
      </defs>

      <rect x="0" y="0" width="1500" height="1570" fill={COLOR.paper} />

      <rect
        x="32"
        y="32"
        width="1436"
        height="150"
        rx="18"
        fill="#ffffff"
        stroke={COLOR.border}
        strokeWidth={1.5}
      />
      <text
        x="48"
        y="60"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={20}
        fontWeight={700}
      >
        用户输入（原始输入）
      </text>
      {ARCHITECTURE_INPUTS.map((input: ArchitectureInput, index: number) => (
        <NodeBox
          key={input.title}
          x={inputXs[index]}
          y={78}
          w={456}
          h={88}
          title={`${input.index} ${input.title}`}
          lines={input.lines}
          fill={COLOR.inputFill}
          stroke={COLOR.inputStroke}
          titleSize={17}
          lineSize={13}
        />
      ))}

      <path
        d="M 276 166 L 276 200 L 482 200"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      <path
        d="M 748 166 L 748 200 L 482 200"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      <path
        d="M 1220 166 L 1220 200 L 482 200"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      <path
        d="M 482 200 L 482 222"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <rect
        x="32"
        y="222"
        width="900"
        height="900"
        rx="20"
        fill={COLOR.omniFill}
        stroke={COLOR.omniStroke}
        strokeWidth={2}
      />
      <text
        x="56"
        y="260"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={24}
        fontWeight={700}
      >
        Qwen-Omni Realtime（Omini）
      </text>
      <text
        x="56"
        y="284"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={13}
      >
        人设定义写在 Omini 内部：人设文本决定语音，动作 FC 与两类媒体规则各自独立触发
      </text>

      <rect
        x="56"
        y="304"
        width="852"
        height="52"
        rx={12}
        fill={COLOR.personaFill}
        stroke={COLOR.personaStroke}
        strokeWidth={1.6}
      />
      <text
        x="76"
        y="336"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={16}
        fontWeight={650}
      >
        人设 s2s_persona（Omini 内部的配置与规则）
      </text>
      <text
        x="888"
        y="336"
        fill={COLOR.personaStroke}
        fontFamily={SANS_FONT}
        fontSize={12}
        fontWeight={600}
        textAnchor="end"
      >
        不是用户输入
      </text>

      {ARCHITECTURE_PERSONA_DRIVEN_PORTS.map(
        (port: ArchitecturePersonaDrivenPort, index: number) => {
          const rowY = rowYs[index];
          return (
            <g key={port.id}>
              <rect
                x={56}
                y={rowY}
                width={852}
                height={140}
                rx={14}
                fill={COLOR.personaFill}
                stroke={COLOR.personaStroke}
                strokeWidth={1.6}
              />
              <text
                x={76}
                y={rowY + 30}
                fill={COLOR.ink}
                fontFamily={SANS_FONT}
                fontSize={15.5}
                fontWeight={650}
              >
                {port.personaTitle} ·{' '}
                <tspan fontFamily={MONO_FONT} fontSize={13}>
                  {port.personaField}
                </tspan>
              </text>
              <text
                x={76}
                y={rowY + 56}
                fill={COLOR.muted}
                fontFamily={SANS_FONT}
                fontSize={13}
              >
                {port.defines}
              </text>
              <text
                x={76}
                y={rowY + 80}
                fill={COLOR.ink}
                fontFamily={SANS_FONT}
                fontSize={13.5}
              >
                {port.effect}
              </text>
              <text
                x={76}
                y={rowY + 112}
                fill={COLOR.personaStroke}
                fontFamily={SANS_FONT}
                fontSize={12.5}
                fontWeight={600}
              >
                → Vidu 端口：{port.portType}
              </text>

              <path
                d={`M 908 ${rowCenters[index]} L 1034 ${rowCenters[index]}`}
                fill="none"
                stroke={COLOR.personaStroke}
                strokeWidth={2}
                markerEnd="url(#arch-arrow-persona)"
              />
              <text
                x={971}
                y={rowCenters[index] - 8}
                fill={COLOR.personaStroke}
                fontFamily={SANS_FONT}
                fontSize={11}
                fontWeight={600}
                textAnchor="middle"
              >
                {port.arrowLabel}
              </text>
            </g>
          );
        },
      )}

      <rect
        x="56"
        y="1010"
        width="852"
        height="88"
        rx={14}
        fill="#fffdf6"
        stroke={COLOR.border}
        strokeWidth={1.6}
        strokeDasharray="7 5"
      />
      <text
        x="76"
        y="1040"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15.5}
        fontWeight={650}
      >
        FC 工具结果（交互中间产物，不是用户输入）
      </text>
      <text
        x="76"
        y="1066"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={13}
      >
        function_call_output → conversation.item.create 回传 Omini
      </text>
      <text
        x="76"
        y="1088"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={13}
      >
        任意 FC 执行后独立回传；本轮已播报时不再 response.create
      </text>

      <rect
        x="1010"
        y="222"
        width="458"
        height="900"
        rx="20"
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        strokeWidth={2}
      />
      <text
        x="1034"
        y="260"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={24}
        fontWeight={700}
      >
        Vidu 数字人端口
      </text>
      <text
        x="1034"
        y="284"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={13}
      >
        Omini 出来的内容按类型发送到不同端口，三类互不互斥
      </text>

      {ARCHITECTURE_PERSONA_DRIVEN_PORTS.map(
        (port: ArchitecturePersonaDrivenPort, index: number) => (
          <PortCard
            key={port.id}
            x={1034}
            y={rowYs[index]}
            port={port}
          />
        ),
      )}

      <rect
        x="1034"
        y="1010"
        width="410"
        height="88"
        rx={14}
        fill="#ffffff"
        stroke={COLOR.viduStroke}
        strokeWidth={1.4}
      />
      <text
        x="1052"
        y="1040"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15.5}
        fontWeight={650}
      >
        下发关系
      </text>
      <text
        x="1052"
        y="1066"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.5}
      >
        动作 FC / 离线视频 / 参考图互不互斥
      </text>
      <text
        x="1052"
        y="1088"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={12.5}
      >
        可同轮同时下发；语音走音频轨，其余走 WS 信令
      </text>

      <path
        d="M 1010 1054 L 908 1054"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        strokeDasharray="5 5"
        markerEnd="url(#arch-arrow)"
      />
      <text
        x={934}
        y={1046}
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={11}
      >
        执行后回传
      </text>

      <NodeBox
        x={32}
        y={1162}
        w={1436}
        h={88}
        title="Vidu WebSocket 信令"
        lines={[
          'type=1 conn_init · 5 挂断 · 7 打断 · 9 动作 · 11 参考图',
          'type=12 ack · 16 离线视频 · 104 最终结果',
        ]}
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        titleSize={21}
        lineSize={15}
      />
      <path
        d="M 1239 1122 L 1239 1162"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <path
        d="M 750 1250 L 750 1290"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <NodeBox
        x={360}
        y={1290}
        w={780}
        h={84}
        title="Vidu 数字人组件"
        lines={['形象 / 音色 / 口型 / 动作 / 离线视频 / 参考图 / 空闲动作']}
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        titleSize={21}
        lineSize={15}
      />
      <path
        d="M 750 1374 L 750 1414"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <NodeBox
        x={360}
        y={1414}
        w={780}
        h={78}
        title="ARTC 主舞台（浏览器播放）"
        lines={['数字人画面 + 声音']}
        fill={COLOR.stageFill}
        stroke={COLOR.stageStroke}
        titleSize={21}
        lineSize={15}
      />

      <g>
        <rect x="48" y="1534" width="16" height="16" rx="4" fill={COLOR.personaFill} stroke={COLOR.personaStroke} />
        <text x="72" y="1547" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>人设</text>
        <rect x="156" y="1534" width="16" height="16" rx="4" fill={COLOR.inputFill} stroke={COLOR.inputStroke} />
        <text x="180" y="1547" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>用户输入</text>
        <rect x="284" y="1534" width="16" height="16" rx="4" fill={COLOR.omniFill} stroke={COLOR.omniStroke} />
        <text x="308" y="1547" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Omini</text>
        <rect x="384" y="1534" width="16" height="16" rx="4" fill={COLOR.viduFill} stroke={COLOR.viduStroke} />
        <text x="408" y="1547" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Vidu 端口 / 渲染</text>
        <rect x="584" y="1534" width="16" height="16" rx="4" fill={COLOR.fcFill} stroke={COLOR.fcStroke} />
        <text x="608" y="1547" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>FC</text>
        <rect x="674" y="1534" width="16" height="16" rx="4" fill={COLOR.stageFill} stroke={COLOR.stageStroke} />
        <text x="698" y="1547" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>ARTC 主舞台</text>
      </g>
    </svg>
  );
};

export default ArchitectureDiagram;
