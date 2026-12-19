import { BookUser } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Image } from '@client/src/components/ui/image';
import { cn } from '@client/src/lib/utils';
import type { S2SAvatar, S2SPersona } from '@shared/api.interface';

interface PersonaSelectProps {
  personas: S2SPersona[];
  avatars: S2SAvatar[];
  value: string;
  loading: boolean;
  error: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}

function PersonaAvatar({
  avatar,
  fallback,
  size = 'sm',
}: {
  avatar?: S2SAvatar;
  fallback: string;
  size?: 'sm' | 'md';
}) {
  const [failed, setFailed] = useState(false);
  const dimension = size === 'md' ? 28 : 24;

  useEffect(() => {
    setFailed(false);
  }, [avatar?.coverUrl]);

  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted font-medium text-muted-foreground',
        size === 'md' ? 'h-7 w-7 text-[11px]' : 'h-6 w-6 text-[10px]',
      )}
    >
      {avatar?.coverUrl && !failed ? (
        <Image
          src={avatar.coverUrl}
          alt=""
          width={dimension}
          height={dimension}
          sizes={`${dimension}px`}
          loading={size === 'sm' ? 'eager' : 'lazy'}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        (fallback.trim().slice(0, 1) || '人')
      )}
    </span>
  );
}

export function PersonaSelect({
  personas,
  avatars,
  value,
  loading,
  error,
  disabled,
  onChange,
}: PersonaSelectProps) {
  const avatarById = new Map(avatars.map((avatar) => [avatar.id, avatar]));
  const selectedPersona = personas.find((persona) => persona.id === value);

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BookUser
        className="h-4 w-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">
        人设
      </span>
      <Select
        value={value}
        onValueChange={onChange}
        disabled={disabled || loading}
      >
        <SelectTrigger
          className="h-10 w-[240px] px-2.5"
          aria-label="选择人设"
          title="选择后，本场使用该人设的形象、人设文本与音色"
        >
          <SelectValue
            placeholder={
              loading ? '读取人设库…' : error ? '人设库读取失败' : '选择人设'
            }
          >
            {selectedPersona ? (
              <span className="flex min-w-0 items-center gap-2">
                <PersonaAvatar
                  avatar={avatarById.get(selectedPersona.avatarId)}
                  fallback={selectedPersona.avatarLabel || selectedPersona.name}
                />
                <span className="truncate">{selectedPersona.name}</span>
              </span>
            ) : undefined}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {personas.map((persona) => {
            const avatar = avatarById.get(persona.avatarId);
            return (
              <SelectItem key={persona.id} value={persona.id} className="py-1.5">
                <span className="flex min-w-0 items-center gap-2.5">
                  <PersonaAvatar
                    avatar={avatar}
                    fallback={persona.avatarLabel || persona.name}
                    size="md"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px]">
                      {persona.name}
                    </span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {persona.avatarLabel || avatar?.name || '未绑定形象'}
                    </span>
                  </span>
                </span>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
