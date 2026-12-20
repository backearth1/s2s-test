import {
  AudioLines,
  ListChecks,
  MessageSquare,
  ScrollText,
  SlidersHorizontal,
  Users,
  Workflow,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

import { cn } from '@client/src/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: typeof AudioLines;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Omini', icon: AudioLines, end: true },
  { to: '/llm-tts', label: 'LLM+TTS', icon: MessageSquare },
  { to: '/action-test', label: '动作库测试', icon: ListChecks },
  { to: '/personas', label: '人设库', icon: Users },
  { to: '/sessions', label: '会话记录', icon: ScrollText },
  { to: '/architecture', label: '流程架构', icon: Workflow },
  { to: '/settings', label: '全局配置', icon: SlidersHorizontal },
];

const Brand = () => (
  <div className="flex items-center gap-3 px-5 py-5">
    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/12 ring-1 ring-primary/30">
      <AudioLines className="h-[18px] w-[18px] text-primary" aria-hidden="true" />
    </div>
    <div className="min-w-0">
      <div className="font-display truncate text-[15px] font-semibold text-sidebar-foreground">
        S2S测试
      </div>
      <div className="truncate text-[11px] text-muted-foreground">实时语音体验台</div>
    </div>
  </div>
);

const NavList = ({ compact = false }: { compact?: boolean }) => (
  <nav className={cn('flex gap-1', compact ? 'flex-row' : 'flex-col px-3')}>
    {NAV_ITEMS.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
        className={({ isActive }) =>
          cn(
            'group relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors duration-200',
            compact ? 'justify-center px-3' : '',
            isActive
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
          )
        }
      >
        {({ isActive }) => (
          <>
            <span
              className={cn(
                'absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-primary transition-opacity duration-200',
                isActive ? 'opacity-100' : 'opacity-0',
                compact ? 'hidden' : '',
              )}
              aria-hidden="true"
            />
            <item.icon className="h-[15px] w-[15px]" aria-hidden="true" />
            <span className={compact ? 'sr-only' : ''}>{item.label}</span>
          </>
        )}
      </NavLink>
    ))}
  </nav>
);

const Layout = () => {
  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-[228px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <Brand />
        <div className="px-5 pb-2 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground/70">
          工作区
        </div>
        <NavList />
        <div className="mt-auto flex items-center gap-2 border-t border-sidebar-border px-5 py-4 text-[11px] text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
          内部测试环境
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-4 border-b border-border bg-sidebar/80 px-4 py-3 backdrop-blur lg:hidden">
          <div className="font-display text-[15px] font-semibold">S2S测试</div>
          <NavList compact />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
