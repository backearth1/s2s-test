import { useEffect, useState } from 'react';

import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Textarea } from '@client/src/components/ui/textarea';

interface PersonaDialogProps {
  open: boolean;
  value: string;
  defaultPersona: string;
  onOpenChange: (open: boolean) => void;
  onApply: (persona: string) => void;
}

export function PersonaDialog({
  open,
  value,
  defaultPersona,
  onOpenChange,
  onApply,
}: PersonaDialogProps) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    if (open) {
      setDraft(value || defaultPersona);
    }
  }, [open, value, defaultPersona]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px]">
        <DialogHeader>
          <DialogTitle>本次会话人设</DialogTitle>
          <DialogDescription>
            只对本次会话生效；留空使用配置页的默认人设。建议写成口语化、短句的说话方式。
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="你是「小夏」，一位亲切、反应快的数字人伙伴……"
          className="min-h-[180px]"
          aria-label="会话人设"
        />
        <DialogFooter className="gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              onApply('');
              onOpenChange(false);
            }}
          >
            使用默认
          </Button>
          <Button
            onClick={() => {
              onApply(draft.trim());
              onOpenChange(false);
            }}
          >
            应用到本次
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
