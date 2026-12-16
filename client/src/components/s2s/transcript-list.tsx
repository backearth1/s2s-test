import dayjs from 'dayjs';
import { useEffect, useRef } from 'react';

import { cn } from '@client/src/lib/utils';
import type { S2SChatMessage } from '@client/src/features/s2s/types';

interface TranscriptListProps {
  messages: S2SChatMessage[];
  emptyHint: string;
  className?: string;
}

export function TranscriptList({
  messages,
  emptyHint,
  className,
}: TranscriptListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, messages[messages.length - 1]?.text]);

  if (messages.length === 0) {
    return (
      <div
        className={cn(
          'flex flex-1 items-center justify-center px-6 text-center text-[12px] leading-relaxed text-muted-foreground',
          className,
        )}
      >
        {emptyHint}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-3',
        className,
      )}
    >
      {messages.map((message) => {
        const isAction = message.tone === 'action';
        return (
          <div
            key={message.id}
            className={cn(
              'max-w-[92%] rounded-lg px-3 py-2 text-[13px] leading-relaxed',
              message.role === 'user' &&
                'self-end border border-primary/25 bg-primary/10 text-foreground',
              message.role === 'assistant' &&
                'self-start border border-border bg-card text-foreground',
              message.role === 'system' &&
                !isAction &&
                'self-center border-0 bg-transparent px-0 py-0.5 text-[11px] text-muted-foreground',
              isAction &&
                'self-start border border-status-warn/40 bg-status-warn/10 text-foreground',
            )}
          >
            {isAction ? (
              <>
                <div className="mb-1 flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-status-warn">
                  <span>动作</span>
                  <span className="tnum">{dayjs(message.at).format('HH:mm:ss')}</span>
                </div>
                <div className="whitespace-pre-wrap break-words">{message.text}</div>
              </>
            ) : message.role === 'system' ? (
              <span className="flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-muted-foreground/60" aria-hidden="true" />
                {message.text}
              </span>
            ) : (
              <>
                <div className="mb-1 flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <span>{message.role === 'user' ? '你' : '数字人'}</span>
                  <span className="tnum">{dayjs(message.at).format('HH:mm:ss')}</span>
                  {message.pending ? (
                    <span className="h-1 w-1 animate-pulse rounded-full bg-primary" aria-hidden="true" />
                  ) : null}
                </div>
                <div className="whitespace-pre-wrap break-words">{message.text}</div>
              </>
            )}
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
