import type { RefObject } from 'react';

import {
  ARCHITECTURE_FC_SPECS,
  ARCHITECTURE_INPUTS,
  type ArchitectureFcSpec,
  type ArchitectureInput,
} from './architecture-data';

const SANS_FONT = 'Noto Sans SC, Noto Sans, sans-serif';
const MONO_FONT = 'JetBrains Mono, Noto Sans SC, monospace';

const COLOR = {
  paper: '#fbfaf6',
  ink: '#1f2a24',
  muted: '#5f6b63',
  border: '#d8d4c8',
  arrow: '#6f7b73',
  inputFill: '#eef6ff',
  inputStroke: '#5b86c5',
  omniFill: '#fff4dc',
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

interface ArrowLabelProps {
  x: number;
  y: number;
  text: string;
  anchor?: 'start' | 'middle' | 'end';
}

const ArrowLabel = ({ x, y, text, anchor = 'start' }: ArrowLabelProps) => (
  <text
    x={x}
    y={y}
    fill={COLOR.muted}
    fontFamily={SANS_FONT}
    fontSize={13}
    textAnchor={anchor}
  >
    {text}
  </text>
);

interface ArchitectureDiagramProps {
  svgRef: RefObject<SVGSVGElement | null>;
}

const ArchitectureDiagram = ({ svgRef }: ArchitectureDiagramProps) => {
  const inputXs: number[] = [48, 406, 764, 1122];
  const outputCenters: number[] = [198, 540, 1091];
  const rowYs: number[] = [704, 839, 974, 1109];
  const rowCenters: number[] = rowYs.map((y: number) => y + 60);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1500 1680"
      width="100%"
      role="img"
      aria-labelledby="architecture-diagram-title architecture-diagram-desc"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block', minWidth: 980, height: 'auto' }}
    >
      <title id="architecture-diagram-title">S2 + Omini 流程架构图</title>
      <desc id="architecture-diagram-desc">
        Omini 的输入、语音与文本输出、四类 function call，以及它们如何控制 Vidu 数字人。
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
      </defs>

      <rect x="0" y="0" width="1500" height="1680" fill={COLOR.paper} />

      <rect
        x="32"
        y="32"
        width="1436"
        height="164"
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
        Omini 输入
      </text>
      {ARCHITECTURE_INPUTS.map((input: ArchitectureInput, index: number) => (
        <NodeBox
          key={input.title}
          x={inputXs[index]}
          y={72}
          w={330}
          h={104}
          title={`${input.index} ${input.title}`}
          lines={input.lines}
          fill={COLOR.inputFill}
          stroke={COLOR.inputStroke}
          titleSize={19}
          lineSize={14}
        />
      ))}

      <NodeBox
        x={450}
        y={244}
        w={600}
        h={128}
        title="Qwen-Omni Realtime"
        lines={['VAD / ASR / 理解 / 生成 / function call 决策', '浏览器 WebRTC 直连；服务端只代理 SDP']}
        fill={COLOR.omniFill}
        stroke={COLOR.omniStroke}
        titleSize={26}
        lineSize={17}
      />

      <path
        d="M 750 196 L 750 244"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <text
        x="48"
        y="420"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={20}
        fontWeight={700}
      >
        Omini 输出
      </text>

      <NodeBox
        x={48}
        y={438}
        w={300}
        h={112}
        title="语音输出"
        lines={['24k PCM', '由浏览器喂给 Vidu']}
        fill={COLOR.outputFill}
        stroke={COLOR.outputStroke}
        titleSize={20}
      />
      <NodeBox
        x={390}
        y={438}
        w={300}
        h={112}
        title="文本输出"
        lines={['assistant 文本 / 字幕', '按句发 Vidu type=10']}
        fill={COLOR.outputFill}
        stroke={COLOR.outputStroke}
        titleSize={20}
      />
      <NodeBox
        x={730}
        y={438}
        w={722}
        h={112}
        title="function_call 输出"
        lines={[
          '四类动作 FC 共用单轮动作锁；每轮用户对话仅 1 个动作类 FC 生效',
          '未配置的 FC 不会注册到 Omini',
        ]}
        fill={COLOR.outputFill}
        stroke={COLOR.outputStroke}
        titleSize={20}
        lineSize={16}
      />

      <path
        d="M 750 372 L 750 405 L 198 405 L 198 438"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d="M 750 405 L 540 405 L 540 438"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d="M 750 405 L 1091 405 L 1091 438"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <NodeBox
        x={48}
        y={616}
        w={300}
        h={92}
        title="PcmFeeder"
        lines={['48B/ms 音频喂流 → Vidu WS 音频']}
        fill={COLOR.engineFill}
        stroke={COLOR.engineStroke}
        titleSize={19}
        lineSize={14}
      />
      <NodeBox
        x={390}
        y={616}
        w={300}
        h={92}
        title="文本通道"
        lines={['按句发送 Vidu type=10（回复文本）']}
        fill={COLOR.engineFill}
        stroke={COLOR.engineStroke}
        titleSize={19}
        lineSize={14}
      />
      <path
        d="M 198 550 L 198 616"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d="M 540 550 L 540 616"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <g>
        <rect
          x={780}
          y={586}
          width={672}
          height={84}
          rx={14}
          fill={COLOR.warnFill}
          stroke={COLOR.warnStroke}
          strokeWidth={1.8}
        />
        <text
          x={800}
          y={618}
          fill={COLOR.ink}
          fontFamily={SANS_FONT}
          fontSize={19}
          fontWeight={650}
        >
          单轮动作锁 · turnActionTriggered
        </text>
        <text
          x={800}
          y={646}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={15}
        >
          否 → 按 FC name 分发到下方四类 FC　｜　是 → 同轮后续 FC 返回 skipped
        </text>
      </g>
      <path
        d="M 1116 550 L 1116 586"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <path
        d="M 780 628 L 748 628 L 748 1169"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      {rowCenters.map((center: number) => (
        <path
          key={`dispatch-${center}`}
          d={`M 748 ${center} L 780 ${center}`}
          fill="none"
          stroke={COLOR.arrow}
          strokeWidth={2.2}
          markerEnd="url(#arch-arrow)"
        />
      ))}

      {ARCHITECTURE_FC_SPECS.map((spec: ArchitectureFcSpec, index: number) => {
        const rowY = rowYs[index];
        return (
          <g key={spec.id}>
            <NodeBox
              x={780}
              y={rowY}
              w={360}
              h={120}
              title={spec.name}
              lines={[`例：${spec.example}`, spec.execution]}
              fill={COLOR.fcFill}
              stroke={COLOR.fcStroke}
              titleSize={18}
              lineSize={14}
              mono
            />
            <path
              d={`M 1140 ${rowCenters[index]} L 1160 ${rowCenters[index]}`}
              fill="none"
              stroke={COLOR.arrow}
              strokeWidth={2.2}
              markerEnd="url(#arch-arrow)"
            />
            <NodeBox
              x={1160}
              y={rowY}
              w={292}
              h={120}
              title={spec.viduTitle}
              lines={spec.viduLines}
              fill={COLOR.viduFill}
              stroke={COLOR.viduStroke}
              titleSize={17}
              lineSize={14}
              mono
            />
            <path
              d={`M 1452 ${rowCenters[index]} L 1474 ${rowCenters[index]}`}
              fill="none"
              stroke={COLOR.arrow}
              strokeWidth={2.2}
            />
          </g>
        );
      })}

      <path
        d="M 1474 764 L 1474 1320 L 1452 1320"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <path
        d="M 198 708 L 198 728 L 24 728 L 24 1320 L 48 1320"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <ArrowLabel x={36} y={1030} text="音频" />
      <path
        d="M 540 708 L 540 728 L 700 728 L 700 1276"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <ArrowLabel x={708} y={1010} text="type=10" />

      <g>
        <rect
          x={48}
          y={780}
          width={620}
          height={116}
          rx={14}
          fill="#fffdf6"
          stroke={COLOR.border}
          strokeWidth={1.6}
          strokeDasharray="7 5"
        />
        <text
          x={68}
          y={812}
          fill={COLOR.ink}
          fontFamily={SANS_FONT}
          fontSize={18}
          fontWeight={650}
        >
          FC 回执闭环
        </text>
        <text x={68} y={840} fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={14}>
          处理完 FC → function_call_output → 回传 Omini 输入④
        </text>
        <text x={68} y={862} fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={14}>
          本轮已有语音 / 文本输出：不再 response.create
        </text>
        <text x={68} y={884} fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={14}>
          本轮未播报：发送 response.create 继续生成
        </text>
      </g>
      <path
        d="M 748 764 L 690 764 L 690 838 L 668 838"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        strokeDasharray="6 6"
        markerEnd="url(#arch-arrow)"
      />

      <NodeBox
        x={48}
        y={1276}
        w={1404}
        h={88}
        title="Vidu WebSocket 信令"
        lines={[
          'type=1 conn_init · 5 挂断 · 7 打断 · 9 动作 · 10 回复文本 · 11 参考图',
          'type=12 ack · 16 离线视频 · 104 最终结果',
        ]}
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        titleSize={21}
        lineSize={15}
      />

      <path
        d="M 750 1364 L 750 1404"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <NodeBox
        x={360}
        y={1404}
        w={780}
        h={84}
        title="Vidu 数字人组件"
        lines={['口型 / 动作 / 离线视频 / 参考图']}
        fill={COLOR.viduFill}
        stroke={COLOR.viduStroke}
        titleSize={21}
        lineSize={15}
      />
      <path
        d="M 750 1488 L 750 1528"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <NodeBox
        x={360}
        y={1528}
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
        <rect x="48" y="1638" width="16" height="16" rx="4" fill={COLOR.inputFill} stroke={COLOR.inputStroke} />
        <text x="72" y="1651" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Omini 输入</text>
        <rect x="176" y="1638" width="16" height="16" rx="4" fill={COLOR.omniFill} stroke={COLOR.omniStroke} />
        <text x="200" y="1651" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Omini</text>
        <rect x="276" y="1638" width="16" height="16" rx="4" fill={COLOR.outputFill} stroke={COLOR.outputStroke} />
        <text x="300" y="1651" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>输出</text>
        <rect x="366" y="1638" width="16" height="16" rx="4" fill={COLOR.fcFill} stroke={COLOR.fcStroke} />
        <text x="390" y="1651" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>FC</text>
        <rect x="446" y="1638" width="16" height="16" rx="4" fill={COLOR.engineFill} stroke={COLOR.engineStroke} />
        <text x="470" y="1651" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>浏览器引擎</text>
        <rect x="576" y="1638" width="16" height="16" rx="4" fill={COLOR.viduFill} stroke={COLOR.viduStroke} />
        <text x="600" y="1651" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Vidu 控制 / 渲染</text>
        <rect x="746" y="1638" width="16" height="16" rx="4" fill={COLOR.stageFill} stroke={COLOR.stageStroke} />
        <text x="770" y="1651" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>ARTC 主舞台</text>
      </g>
    </svg>
  );
};

export default ArchitectureDiagram;
