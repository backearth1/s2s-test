import {
  Activity,
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { TranscriptList } from '@client/src/components/s2s/transcript-list';
import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { cn } from '@client/src/lib/utils';
import { formatDuration } from '@client/src/features/s2s/format';
import type { S2SLink, S2SSessionView } from '@client/src/features/s2s/types';
import type { S2SConfigView } from '@shared/api.interface';

interface SessionPanelProps {
  view: S2SSessionView;
  config: S2SConfigView;
  avatarId: string;
  mode?: 'qwen' | 'llm-tts';
  minimaxVoiceId?: string;
}

function linkTone(link: S2SLink): {
  icon: typeof CheckCircle2;
  className: string;
} {
  if (link.status === 'ok') {
    return { icon: CheckCircle2, className: 'text-status-ok' };
  }
  if (link.status === 'error') {
    return { icon: AlertCircle, className: 'text-status-live' };
  }
  if (link.status === 'connecting') {
    return { icon: Loader2, className: 'animate-spin text-status-warn' };
  }
  return { icon: CircleDashed, className: 'text-muted-foreground/60' };
}

const LINK_ENTRIES = [
  { key: 'vidu', label: 'Vidu 会话' },
  { key: 'feed', label: '数字人喂流' },
  { key: 'artc', label: 'ARTC 画面' },
  { key: 'qwen', label: 'Qwen 实时' },
  { key: 'llm', label: 'LLM 对话' },
  { key: 'tts', label: 'MiniMax TTS' },
  { key: 'mic', label: '麦克风' },
] as const;

export function SessionPanel({
  view,
  config,
  avatarId,
  mode = 'qwen',
  minimaxVoiceId = '',
}: SessionPanelProps) {
  const [tab, setTab] = useState<'transcript' | 'links'>('transcript');
  const isLlmTts = mode === 'llm-tts';
  const ready = isLlmTts
    ? config.ready.vidu &&
      config.ready.llm &&
      config.ready.tts &&
      Boolean(avatarId) &&
      Boolean(minimaxVoiceId.trim())
    : config.ready.vidu && config.ready.qwen && Boolean(avatarId);

  if (view.phase === 'idle') {
    const items = isLlmTts
      ? [
          { label: 'Vidu API Key', ok: config.ready.vidu },
          { label: 'LLM 凭证', ok: config.ready.llm },
          { label: 'MiniMax TTS 凭证', ok: config.ready.tts },
          { label: '数字人形象', ok: Boolean(avatarId) },
          {
            label: 'MiniMax TTS 音色',
            ok: Boolean(minimaxVoiceId.trim()),
          },
        ]
      : [
          { label: 'Vidu API Key', ok: config.ready.vidu },
          { label: 'Qwen-Omni 凭证', ok: config.ready.qwen },
          { label: '数字人形象', ok: Boolean(avatarId) },
          { label: '麦克风', ok: view.links.mic.status === 'ok' },
        ];
    return (
      <>
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="text-[13px] font-medium">开始前检查</div>
          <Badge
            variant="outline"
            className={cn(
              'border-current/30',
              ready ? 'text-status-ok' : 'text-status-warn',
            )}
          >
            {ready ? '就绪' : '待配置'}
          </Badge>
        </div>
        <ul className="flex flex-col gap-1 p-3">
          {items.map((item) => (
            <li
              key={item.label}
              className="flex gap-3 rounded-md px-2 py-2.5 hover:bg-accent/60"
            >
              {item.ok ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-status-ok"
                  aria-hidden="true"
                />
              ) : (
                <CircleDashed
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 text-[13px]">{item.label}</div>
            </li>
          ))}
        </ul>
        <div className="mt-auto space-y-2 border-t border-border p-4">
          <Button className="w-full" asChild>
            <Link to="/settings">
              <ShieldCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
              配置凭证与音色
            </Link>
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center gap-1 border-b border-border px-3 py-2">
        {(
          [
            { key: 'transcript', label: '实时字幕' },
            { key: 'links', label: '链路状态' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              'rounded-md px-3 py-1.5 text-[12px] transition-colors duration-200',
              tab === item.key
                ? 'bg-accent text-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {item.label}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-2 pr-1 text-[10px] text-muted-foreground">
          <span className="tnum">{formatDuration(view.metrics.durationSec)}</span>
          <span>·</span>
          <span>{view.messages.filter((m) => m.role !== 'system').length} 条</span>
        </span>
      </div>

      {tab === 'transcript' ? (
        <TranscriptList messages={view.messages} emptyHint="" />
      ) : (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div className="space-y-1">
            {LINK_ENTRIES.filter((entry) =>
              isLlmTts
                ? entry.key !== 'qwen' && entry.key !== 'mic'
                : entry.key !== 'llm' && entry.key !== 'tts',
            ).map((entry) => {
              const link = view.links[entry.key];
              const tone = linkTone(link);
              const Icon = tone.icon;
              return (
                <div
                  key={entry.key}
                  className="flex items-start gap-3 rounded-md px-2 py-2 hover:bg-accent/60"
                >
                  <Icon
                    className={cn('mt-0.5 h-4 w-4 shrink-0', tone.className)}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span>{entry.label}</span>
                      <span className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                        {link.status === 'ok'
                          ? 'OK'
                          : link.status === 'error'
                            ? 'ERR'
                            : link.status === 'connecting'
                              ? 'SYNC'
                              : 'IDLE'}
                      </span>
                    </div>
                    {link.detail ? (
                      <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {link.detail}
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(isLlmTts
              ? [
                  { label: '会话时长', value: formatDuration(view.metrics.durationSec) },
                  { label: '已喂流', value: `${view.metrics.fedSec}s` },
                  { label: '欠载', value: String(view.metrics.underruns) },
                  { label: '动作', value: String(view.metrics.actions) },
                  { label: '模型事件', value: String(view.metrics.qwenEvents) },
                ]
              : [
                  { label: '会话时长', value: formatDuration(view.metrics.durationSec) },
                  { label: '上行', value: `${view.metrics.upstreamSec}s` },
                  { label: '已喂流', value: `${view.metrics.fedSec}s` },
                  { label: '欠载', value: String(view.metrics.underruns) },
                  { label: '动作', value: String(view.metrics.actions) },
                  { label: '模型事件', value: String(view.metrics.qwenEvents) },
                ]
            ).map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-border/70 bg-muted/30 px-3 py-2"
              >
                <div className="text-[10px] text-muted-foreground">{item.label}</div>
                <div className="tnum mt-1 text-[15px]">{item.value}</div>
              </div>
            ))}
          </div>

          <div className="rounded-md border border-border/70 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <div className="flex items-center justify-between gap-3">
              <span>{isLlmTts ? 'LLM 模型' : 'Qwen 模型'}</span>
              <span className="truncate text-foreground">
                {isLlmTts ? config.llmModel : config.qwenModel}
              </span>
            </div>
            {isLlmTts ? (
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span>MiniMax TTS</span>
                <span className="truncate text-foreground">
                  {config.minimaxTtsModel}
                </span>
              </div>
            ) : null}
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span>画面分辨率</span>
              <span className="tnum text-foreground">
                {view.metrics.videoWidth > 0
                  ? `${view.metrics.videoWidth}×${view.metrics.videoHeight} · ${
                      view.metrics.videoHeight > view.metrics.videoWidth
                        ? '竖屏'
                        : '横屏'
                    }`
                  : '等待拉流'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <span>live_id</span>
              <span className="max-w-[180px] truncate text-foreground">
                {view.liveId || '—'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {view.speaking
                ? '数字人正在说话'
                : view.userSpeaking
                  ? '正在识别你的语音'
                  : isLlmTts
                    ? '等待发送文字'
                    : '等待说话'}
            </span>
          </div>
        </div>
      )}
    </>
  );
}
