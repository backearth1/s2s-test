import { ScrollText } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@client/src/components/ui/button';

const SessionsPage = () => {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1200px] flex-col gap-5 px-4 py-6 lg:px-6">
      <header>
        <h1 className="font-display text-[24px] font-semibold">会话记录</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          每次体验的引擎、形象、时长与完整对话都会保留在这里。
        </p>
      </header>

      <section className="panel flex min-h-[420px] flex-col items-center justify-center gap-4 rounded-lg px-6 py-10 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-muted/50">
          <ScrollText className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
        </div>
        <div>
          <div className="text-[15px] font-medium">还没有会话记录</div>
          <p className="mt-1 text-[12px] text-muted-foreground">
            完成一次实时语音体验后，这里会自动生成记录。
          </p>
        </div>
        <Button asChild>
          <Link to="/">去体验台</Link>
        </Button>
      </section>
    </div>
  );
};

export default SessionsPage;
