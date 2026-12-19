import { Loader2, Pencil, Plus } from 'lucide-react';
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
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';

interface LibraryCreateDialogProps {
  open: boolean;
  pending: boolean;
  mode?: 'create' | 'rename';
  initialName?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => void;
}

export function LibraryCreateDialog({
  open,
  pending,
  mode = 'create',
  initialName = '',
  onOpenChange,
  onSubmit,
}: LibraryCreateDialogProps) {
  const [name, setName] = useState('');
  const isRename = mode === 'rename';

  useEffect(() => {
    if (open) {
      setName(initialName);
    }
  }, [open, initialName]);

  const trimmed = name.trim();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{isRename ? '重命名动作库' : '新建动作库'}</DialogTitle>
          <DialogDescription className="sr-only">
            {isRename ? '修改动作库名称' : '输入动作库名称'}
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
            <Label htmlFor="action-library-name">名称</Label>
            <Input
              id="action-library-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              placeholder="例如：直播带货动作"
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
              ) : isRename ? (
                <Pencil className="mr-1.5 h-4 w-4" aria-hidden="true" />
              ) : (
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              {isRename ? '保存' : '创建'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
