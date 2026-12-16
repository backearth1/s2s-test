import type { S2SPhase } from './types';

export const PHASE_META: Record<
  S2SPhase,
  { label: string; tone: string; dot: string }
> = {
  idle: { label: '未开始', tone: 'text-muted-foreground', dot: 'bg-status-idle' },
  starting: { label: '连线中', tone: 'text-status-warn', dot: 'bg-status-warn' },
  live: { label: '进行中', tone: 'text-status-ok', dot: 'bg-status-ok' },
  ending: { label: '挂断中', tone: 'text-status-warn', dot: 'bg-status-warn' },
  ended: { label: '已结束', tone: 'text-muted-foreground', dot: 'bg-status-idle' },
  error: { label: '异常', tone: 'text-status-live', dot: 'bg-status-live' },
};

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (safe % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}
