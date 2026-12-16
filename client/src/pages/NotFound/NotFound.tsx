import { AudioLines, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@client/src/components/ui/button';

const NotFound = () => {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-primary/30 bg-primary/10">
        <AudioLines className="h-6 w-6 text-primary" aria-hidden="true" />
      </div>
      <div>
        <div className="font-display text-[40px] font-semibold leading-none">404</div>
        <div className="mt-2 text-[15px]">这个页面不在频道里</div>
        <p className="mt-1 text-[12px] text-muted-foreground">
          地址可能已经变更，回到体验台继续测试实时链路。
        </p>
      </div>
      <Button asChild>
        <Link to="/">
          <Compass className="mr-1.5 h-4 w-4" aria-hidden="true" />
          返回体验台
        </Link>
      </Button>
      <div className="text-[11px] text-muted-foreground">S2S测试</div>
    </div>
  );
};

export default NotFound;
