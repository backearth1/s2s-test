import type { RefObject } from 'react';

import {
  ARCHITECTURE_FC_SPECS,
  ARCHITECTURE_INPUTS,
  ARCHITECTURE_PERSONA_FIELDS,
  type ArchitectureFcSpec,
  type ArchitectureInput,
  type ArchitecturePersonaField,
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

interface PersonaCardProps {
  x: number;
  y: number;
  field: ArchitecturePersonaField;
}

const PersonaCard = ({ x, y, field }: PersonaCardProps) => {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={270}
        height={128}
        rx={12}
        fill={COLOR.personaFill}
        stroke={COLOR.personaStroke}
        strokeWidth={1.6}
      />
      <text
        x={x + 16}
        y={y + 27}
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={15}
        fontWeight={650}
      >
        {field.title}
      </text>
      {field.lines.map((line: string, index: number) => (
        <text
          key={`${field.title}-${index}`}
          x={x + 16}
          y={y + 51 + index * 19}
          fill={COLOR.muted}
          fontFamily={MONO_FONT}
          fontSize={11.5}
        >
          {line}
        </text>
      ))}
      <text
        x={x + 16}
        y={y + 51 + field.lines.length * 19 + 4}
        fill={COLOR.personaStroke}
        fontFamily={SANS_FONT}
        fontSize={12}
        fontWeight={600}
      >
        {field.target}
      </text>
    </g>
  );
};

interface ArrowLabelProps {
  x: number;
  y: number;
  text: string;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
}

const ArrowLabel = ({
  x,
  y,
  text,
  fill = COLOR.muted,
  anchor = 'start',
}: ArrowLabelProps) => (
  <text
    x={x}
    y={y}
    fill={fill}
    fontFamily={SANS_FONT}
    fontSize={12}
    textAnchor={anchor}
  >
    {text}
  </text>
);

interface ArchitectureDiagramProps {
  svgRef: RefObject<SVGSVGElement | null>;
}

const ArchitectureDiagram = ({ svgRef }: ArchitectureDiagramProps) => {
  const personaXs: number[] = [48, 334, 620, 906, 1192];
  const inputXs: number[] = [48, 520, 992];
  const rowYs: number[] = [974, 1109, 1244, 1379];
  const rowCenters: number[] = rowYs.map((y: number) => y + 60);

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 1500 1925"
      width="100%"
      role="img"
      aria-labelledby="architecture-diagram-title architecture-diagram-desc"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block', minWidth: 980, height: 'auto' }}
    >
      <title id="architecture-diagram-title">S2 + Omini 流程架构图</title>
      <desc id="architecture-diagram-desc">
        人设定义如何装配系统指令、FC 注册与 Vidu 参数；Omini 原始输入、语音输出、四类 function call 的真实业务案例，以及 FC 工具结果如何作为中间产物回传 Omini。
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

      <rect x="0" y="0" width="1500" height="1925" fill={COLOR.paper} />

      <rect
        x="32"
        y="32"
        width="1436"
        height="218"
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
        人设 s2s_persona：定义什么、如何进入流程
      </text>
      <text
        x="48"
        y="84"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={13}
      >
        人设不是用户输入，而是会话启动时的配置源；服务端读取后装配系统指令、FC 注册与 Vidu 参数。
      </text>
      {ARCHITECTURE_PERSONA_FIELDS.map(
        (field: ArchitecturePersonaField, index: number) => (
          <PersonaCard
            key={field.title}
            x={personaXs[index]}
            y={98}
            field={field}
          />
        ),
      )}

      <path
        d="M 160 250 L 160 282"
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={2}
        markerEnd="url(#arch-arrow)"
      />
      <ArrowLabel
        x={172}
        y={272}
        text="persona + FC 规则 → 系统指令"
        fill={COLOR.personaStroke}
      />

      <rect
        x="32"
        y="282"
        width="1436"
        height="184"
        rx="18"
        fill="#ffffff"
        stroke={COLOR.border}
        strokeWidth={1.5}
      />
      <text
        x="48"
        y="312"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={20}
        fontWeight={700}
      >
        Omini 输入（原始输入与会话上下文）
      </text>
      <text
        x="48"
        y="334"
        fill={COLOR.muted}
        fontFamily={SANS_FONT}
        fontSize={13}
      >
        FC 工具结果是交互中间产物，不在这里；它在引擎处理完 FC 后回传 Omini。
      </text>
      {ARCHITECTURE_INPUTS.map((input: ArchitectureInput, index: number) => (
        <NodeBox
          key={input.title}
          x={inputXs[index]}
          y={350}
          w={456}
          h={100}
          title={`${input.index} ${input.title}`}
          lines={input.lines}
          fill={COLOR.inputFill}
          stroke={COLOR.inputStroke}
          titleSize={18}
          lineSize={14}
        />
      ))}

      <NodeBox
        x={450}
        y={520}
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
        d="M 276 450 L 276 492 L 750 492"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      <path
        d="M 750 450 L 750 492"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      <path
        d="M 1220 450 L 1220 492 L 750 492"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      <path
        d="M 750 492 L 750 520"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <text
        x="48"
        y="690"
        fill={COLOR.ink}
        fontFamily={SANS_FONT}
        fontSize={20}
        fontWeight={700}
      >
        Omini 输出
      </text>

      <NodeBox
        x={48}
        y={708}
        w={320}
        h={112}
        title="语音输出"
        lines={['24k PCM', '由浏览器喂给 Vidu']}
        fill={COLOR.outputFill}
        stroke={COLOR.outputStroke}
        titleSize={20}
      />
      <NodeBox
        x={420}
        y={708}
        w={1032}
        h={112}
        title="function_call 输出"
        lines={[
          '四类动作 FC 共用单轮动作锁；每轮用户对话仅 1 个动作类 FC 生效',
          '只注册人设里明确配置的 FC；未配置的 FC 不会出现在 Omini tools 中',
        ]}
        fill={COLOR.outputFill}
        stroke={COLOR.outputStroke}
        titleSize={20}
        lineSize={16}
      />

      <path
        d="M 750 648 L 750 678 L 208 678 L 208 708"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <path
        d="M 750 678 L 936 678 L 936 708"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <NodeBox
        x={48}
        y={888}
        w={320}
        h={92}
        title="PcmFeeder"
        lines={['48B/ms 音频喂流 → Vidu WS 音频']}
        fill={COLOR.engineFill}
        stroke={COLOR.engineStroke}
        titleSize={19}
        lineSize={14}
      />
      <path
        d="M 208 820 L 208 888"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <g>
        <rect
          x={420}
          y={856}
          width={1032}
          height={84}
          rx={14}
          fill={COLOR.warnFill}
          stroke={COLOR.warnStroke}
          strokeWidth={1.8}
        />
        <text
          x={440}
          y={888}
          fill={COLOR.ink}
          fontFamily={SANS_FONT}
          fontSize={19}
          fontWeight={650}
        >
          单轮动作锁 · turnActionTriggered
        </text>
        <text
          x={440}
          y={916}
          fill={COLOR.muted}
          fontFamily={SANS_FONT}
          fontSize={15}
        >
          否 → 按 FC name 分发　｜　是 → 同轮后续动作类 FC 返回 skipped　｜　下一次用户语音 / 文字重置
        </text>
      </g>
      <path
        d="M 936 820 L 936 856"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <path
        d="M 420 898 L 400 898 L 400 1439"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
      />
      {rowCenters.map((center: number) => (
        <path
          key={`dispatch-${center}`}
          d={`M 400 ${center} L 420 ${center}`}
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
              x={420}
              y={rowY}
              w={530}
              h={120}
              title={spec.name}
              lines={[spec.diagramCase, spec.route]}
              fill={COLOR.fcFill}
              stroke={COLOR.fcStroke}
              titleSize={18}
              lineSize={13}
              mono
            />
            <path
              d={`M 950 ${rowCenters[index]} L 970 ${rowCenters[index]}`}
              fill="none"
              stroke={COLOR.arrow}
              strokeWidth={2.2}
              markerEnd="url(#arch-arrow)"
            />
            <NodeBox
              x={970}
              y={rowY}
              w={482}
              h={120}
              title={spec.viduTitle}
              lines={spec.viduLines}
              fill={COLOR.viduFill}
              stroke={COLOR.viduStroke}
              titleSize={17}
              lineSize={13}
              mono
            />
            <path
              d={`M 1452 ${rowCenters[index]} L 1470 ${rowCenters[index]}`}
              fill="none"
              stroke={COLOR.arrow}
              strokeWidth={2.2}
            />
          </g>
        );
      })}

      <path
        d="M 1470 1034 L 1470 1578 L 1452 1578"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />

      <path
        d="M 1468 141 L 1490 141 L 1490 1600"
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        strokeDasharray="6 5"
      />
      <path
        d="M 1490 764 L 1452 764"
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        strokeDasharray="6 5"
        markerEnd="url(#arch-arrow)"
      />
      <path
        d="M 1490 1600 L 1452 1600"
        fill="none"
        stroke={COLOR.personaStroke}
        strokeWidth={1.8}
        strokeDasharray="6 5"
        markerEnd="url(#arch-arrow)"
      />
      <ArrowLabel
        x={1100}
        y={698}
        text="人设规则 → FC 注册与规则快照"
        fill={COLOR.personaStroke}
      />
      <ArrowLabel
        x={1080}
        y={1526}
        text="形象 / 音色 / 空闲动作 → Vidu"
        fill={COLOR.personaStroke}
      />

      <path
        d="M 208 980 L 208 1000 L 24 1000 L 24 1578 L 48 1578"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <ArrowLabel x={34} y={1300} text="音频" />

      <g>
        <rect
          x={48}
          y={1010}
          width={320}
          height={172}
          rx={14}
          fill="#fffdf6"
          stroke={COLOR.border}
          strokeWidth={1.6}
          strokeDasharray="7 5"
        />
        <text
          x={68}
          y={1042}
          fill={COLOR.ink}
          fontFamily={SANS_FONT}
          fontSize={18}
          fontWeight={650}
        >
          FC 回执闭环
        </text>
        <text x={68} y={1070} fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={14}>
          处理完 FC → function_call_output
        </text>
        <text x={68} y={1092} fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={14}>
          conversation.item.create 回传 Omini
        </text>
        <text x={68} y={1114} fill={COLOR.warnStroke} fontFamily={SANS_FONT} fontSize={14}>
          这是交互中间产物，不是用户输入
        </text>
        <text x={68} y={1136} fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={14}>
          已播报：不再 response.create
        </text>
        <text x={68} y={1158} fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={14}>
          未播报：response.create 续答
        </text>
      </g>
      <path
        d="M 400 1034 L 380 1034 L 380 1096 L 368 1096"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        strokeDasharray="6 6"
        markerEnd="url(#arch-arrow)"
      />
      <path
        d="M 368 1130 L 384 1130 L 384 584 L 450 584"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={1.8}
        strokeDasharray="4 4"
        markerEnd="url(#arch-arrow)"
      />

      <NodeBox
        x={48}
        y={1534}
        w={1404}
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
        d="M 750 1622 L 750 1662"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <NodeBox
        x={360}
        y={1662}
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
        d="M 750 1746 L 750 1786"
        fill="none"
        stroke={COLOR.arrow}
        strokeWidth={2.2}
        markerEnd="url(#arch-arrow)"
      />
      <NodeBox
        x={360}
        y={1786}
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
        <rect x="48" y="1887" width="16" height="16" rx="4" fill={COLOR.personaFill} stroke={COLOR.personaStroke} />
        <text x="72" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>人设</text>
        <rect x="156" y="1887" width="16" height="16" rx="4" fill={COLOR.inputFill} stroke={COLOR.inputStroke} />
        <text x="180" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Omini 输入</text>
        <rect x="284" y="1887" width="16" height="16" rx="4" fill={COLOR.omniFill} stroke={COLOR.omniStroke} />
        <text x="308" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Omini</text>
        <rect x="384" y="1887" width="16" height="16" rx="4" fill={COLOR.outputFill} stroke={COLOR.outputStroke} />
        <text x="408" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>输出</text>
        <rect x="474" y="1887" width="16" height="16" rx="4" fill={COLOR.fcFill} stroke={COLOR.fcStroke} />
        <text x="498" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>FC</text>
        <rect x="554" y="1887" width="16" height="16" rx="4" fill={COLOR.engineFill} stroke={COLOR.engineStroke} />
        <text x="578" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>浏览器引擎</text>
        <rect x="684" y="1887" width="16" height="16" rx="4" fill={COLOR.viduFill} stroke={COLOR.viduStroke} />
        <text x="708" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>Vidu 控制 / 渲染</text>
        <rect x="854" y="1887" width="16" height="16" rx="4" fill={COLOR.stageFill} stroke={COLOR.stageStroke} />
        <text x="878" y="1900" fill={COLOR.muted} fontFamily={SANS_FONT} fontSize={13}>ARTC 主舞台</text>
      </g>
    </svg>
  );
};

export default ArchitectureDiagram;
