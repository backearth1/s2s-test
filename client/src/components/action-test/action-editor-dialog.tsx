import { Loader2, Save } from 'lucide-react';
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
import { Label } from '@client/src/components/ui/label';
import { Textarea } from '@client/src/components/ui/textarea';

interface ActionEditorDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialContent: string;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (content: string) => void;
}

export function ActionEditorDialog({
  open,
  mode,
  initialContent,
  pending,
  onOpenChange,
  onSubmit,
}: ActionEditorDialogProps) {
  const [content, setContent] = useState('');

  useEffect(() => {
    if (open) {
      setContent(initialContent);
    }
  }, [initialContent, open]);

  const trimmed = content.trim();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{mode === 'create' ? '添加动作' : '编辑动作'}</DialogTitle>
          <DialogDescription className="sr-only">
            填写要通过 type9 下发的动作描述
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!trimmed || pending) {
              return;
            }
            onSubmit(trimmed);
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="action-content">动作描述</Label>
              <span className="tnum text-[10px] text-muted-foreground">
                {content.length}/1000
              </span>
            </div>
            <Textarea
              id="action-content"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={1000}
              rows={5}
              placeholder="例如：抬手朝镜头挥挥手，再微笑点头"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              取消
            </Button>
            <Button type="submit" disabled={!trimmed || pending}>
              {pending ? (
                <Loader2
                  className="mr-1.5 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Save className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              {mode === 'create' ? '添加' : '保存'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
