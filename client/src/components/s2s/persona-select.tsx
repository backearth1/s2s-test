import { BookUser } from 'lucide-react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import type { S2SPersona } from '@shared/api.interface';

interface PersonaSelectProps {
  personas: S2SPersona[];
  value: string;
  loading: boolean;
  error: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}

export function PersonaSelect({
  personas,
  value,
  loading,
  error,
  disabled,
  onChange,
}: PersonaSelectProps) {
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
          className="h-9 w-[220px]"
          aria-label="选择人设"
          title="选择后，本场使用该人设的形象、人设文本与音色"
        >
          <SelectValue
            placeholder={
              loading ? '读取人设库…' : error ? '人设库读取失败' : '选择人设'
            }
          />
        </SelectTrigger>
        <SelectContent>
          {personas.map((persona) => (
            <SelectItem key={persona.id} value={persona.id}>
              {persona.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
