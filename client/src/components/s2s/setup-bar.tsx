import { RefreshCw, Settings2 } from 'lucide-react';

import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { cn } from '@client/src/lib/utils';
import type { S2SAvatar } from '@shared/api.interface';

interface SetupBarProps {
  avatars: S2SAvatar[];
  avatarId: string;
  voice: string;
  hasPersona: boolean;
  disabled: boolean;
  avatarLoading: boolean;
  avatarError: boolean;
  onAvatarChange: (id: string, label: string) => void;
  onVoiceChange: (voice: string) => void;
  onRefreshAvatars: () => void;
  onOpenPersona: () => void;
}

export function SetupBar({
  avatars,
  avatarId,
  voice,
  hasPersona,
  disabled,
  avatarLoading,
  avatarError,
  onAvatarChange,
  onVoiceChange,
  onRefreshAvatars,
  onOpenPersona,
}: SetupBarProps) {
  return (
    <section className="panel flex flex-wrap gap-4 rounded-lg p-4">
      <div className="min-w-[240px] flex-1 rounded-md border border-border/70 bg-muted/40 px-3 py-2.5">
        <div className="text-[11px] text-muted-foreground">实时引擎</div>
        <div className="mt-1 flex items-center gap-2 text-[13px]">
          <span>Qwen-Omni Realtime</span>
          <Badge variant="outline" className="border-primary/40 text-primary">
            WebRTC
          </Badge>
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          Doubao / GPT 需要常驻桥接，本环境未包含
        </div>
      </div>

      <div className="min-w-[220px] flex-1">
        <label htmlFor="avatar-select" className="text-[11px] text-muted-foreground">
          数字人形象
        </label>
        <div className="mt-1 flex items-center gap-2">
          <Select
            value={avatarId || undefined}
            onValueChange={(value) => {
              const match = avatars.find((avatar) => avatar.id === value);
              onAvatarChange(value, match?.name ?? value);
            }}
            disabled={disabled}
          >
            <SelectTrigger id="avatar-select" className="flex-1 bg-muted/40">
              <SelectValue placeholder={avatars.length ? '选择形象' : '暂无形象'} />
            </SelectTrigger>
            <SelectContent>
              {avatars.map((avatar) => (
                <SelectItem key={avatar.id} value={avatar.id}>
                  {avatar.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon"
            aria-label="重新加载形象库"
            disabled={disabled || avatarLoading}
            onClick={onRefreshAvatars}
          >
            <RefreshCw
              className={cn('h-4 w-4', avatarLoading && 'animate-spin')}
              aria-hidden="true"
            />
          </Button>
        </div>
        {avatarError ? (
          <div className="mt-1 text-[11px] text-status-live">
            形象库读取失败，请检查 Vidu 凭证
          </div>
        ) : avatars.length === 0 && !avatarLoading ? (
          <div className="mt-1 text-[11px] text-muted-foreground">
            保存 Vidu 凭证后自动加载形象库
          </div>
        ) : null}
      </div>

      <div className="min-w-[160px] flex-1">
        <label htmlFor="voice-input" className="text-[11px] text-muted-foreground">
          音色
        </label>
        <Input
          id="voice-input"
          value={voice}
          onChange={(event) => onVoiceChange(event.target.value)}
          disabled={disabled}
          className="mt-1 bg-muted/40"
          placeholder="Tina"
        />
      </div>

      <div className="min-w-[180px] flex-1">
        <div className="text-[11px] text-muted-foreground">人设</div>
        <Button
          variant="outline"
          className="mt-1 w-full justify-between bg-muted/40 font-normal"
          onClick={onOpenPersona}
          disabled={disabled}
        >
          <span className="truncate">{hasPersona ? '已自定义人设' : '默认人设'}</span>
          <Settings2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Button>
      </div>
    </section>
  );
}
