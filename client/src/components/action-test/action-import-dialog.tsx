import { Loader2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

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

interface ActionImportDialogProps {
  open: boolean;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (items: string[]) => void;
}

function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('文件读取失败'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('文件读取失败'));
    reader.readAsText(file);
  });
}

export function ActionImportDialog({
  open,
  pending,
  onOpenChange,
  onSubmit,
}: ActionImportDialogProps) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [reading, setReading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setText('');
      setFileName('');
      setReading(false);
    }
  }, [open]);

  const items = useMemo(
    () =>
      text
        .replace(/^\uFEFF/u, '')
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    [text],
  );

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setReading(true);
    try {
      const content = await readTextFile(file);
      setText(content);
      setFileName(file.name);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '文件读取失败');
    } finally {
      setReading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending && !reading) {
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle>批量导入动作</DialogTitle>
          <DialogDescription>
            每行一条动作，重复内容会自动跳过。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="action-import-text">动作列表</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={pending || reading}
            >
              {reading ? (
                <Loader2
                  className="mr-1.5 h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Upload className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              )}
              读取文件
            </Button>
          </div>
          <Textarea
            id="action-import-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={10}
            placeholder="每行一条动作描述"
          />
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="truncate">{fileName || '支持 TXT / CSV 文件'}</span>
            <span className="tnum shrink-0">已识别 {items.length} 条</span>
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={pending || reading}
          >
            取消
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (items.length > 0) {
                onSubmit(items);
              }
            }}
            disabled={items.length === 0 || pending || reading}
          >
            {pending ? (
              <Loader2
                className="mr-1.5 h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Upload className="mr-1.5 h-4 w-4" aria-hidden="true" />
            )}
            导入
          </Button>
        </DialogFooter>
        <input
          ref={inputRef}
          type="file"
          accept=".txt,.csv,text/plain,text/csv"
          className="hidden"
          onChange={(event) => void handleFileChange(event)}
        />
      </DialogContent>
    </Dialog>
  );
}
