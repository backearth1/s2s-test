import { AudioLines, CheckCircle2, Circle, Mic, PhoneOff, Radio, Settings2 } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Badge } from '@client/src/components/ui/badge';
import { Button } from '@client/src/components/ui/button';

const CHECK_ITEMS = [
  { label: 'Vidu API Key', hint: '用于创建数字人会话与 ARTC 拉流' },
  { label: 'Qwen-Omni 凭证', hint: 'API Key 与业务空间 ID' },
  { label: '数字人形象', hint: '从 Vidu 资产库选择一个 avatar_id' },
  { label: '麦克风权限', hint: '浏览器授权后开始采集' },
];

const ConsolePage = () => {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1440px] flex-col gap-5 px-4 py-6 lg:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-[24px] font-semibold">实时语音体验台</h1>
            <Badge variant="outline" className="border-status-idle/40 text-muted-foreground">
              <Circle className="mr-1 h-2 w-2 fill-current" aria-hidden="true" />
              未开始
            </Badge>
          </div>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Qwen-Omni Realtime 负责听与说，Vidu S3 数字人负责演，验证端到端实时链路。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/sessions">会话记录</Link>
          </Button>
          <Button asChild>
            <Link to="/settings">
              <Settings2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
              前往配置
            </Link>
          </Button>
        </div>
      </header>

      <section className="panel flex flex-wrap gap-4 rounded-lg p-4">
        {[
          { label: '实时引擎', value: 'Qwen-Omni Realtime' },
          { label: '数字人', value: '尚未选择' },
          { label: '音色', value: 'Tina' },
          { label: '人设', value: '默认人设' },
        ].map((item) => (
          <div
            key={item.label}
            className="min-w-[200px] flex-1 rounded-md border border-border/70 bg-muted/40 px-3 py-2.5"
          >
            <div className="text-[11px] text-muted-foreground">{item.label}</div>
            <div className="mt-1 truncate text-[13px]">{item.value}</div>
          </div>
        ))}
      </section>

      <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="flex min-w-0 flex-col gap-3">
          <div className="stage-frame relative flex min-h-[320px] flex-1 items-center justify-center overflow-hidden rounded-lg border border-border">
            <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
              <div className="relative flex h-20 w-20 items-center justify-center">
                <span className="absolute inset-0 rounded-full border border-primary/20" />
                <span className="absolute inset-3 rounded-full border border-primary/30" />
                <AudioLines className="h-7 w-7 text-primary" aria-hidden="true" />
              </div>
              <div>
                <div className="text-[15px] font-medium">会话未开始</div>
                <p className="mt-1 max-w-[360px] text-[12px] leading-relaxed text-muted-foreground">
                  配置凭证与数字人形象后，点击开始会话即可听到她说话并看到口型同步的画面。
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                <span>麦克风上行 16 kHz · 数字人喂流 24 kHz</span>
              </div>
            </div>
          </div>

          <div className="panel flex flex-wrap items-center gap-3 rounded-lg px-4 py-3">
            <Button variant="secondary" size="sm" disabled>
              <Mic className="mr-1.5 h-4 w-4" aria-hidden="true" />
              开麦
            </Button>
            <Button variant="secondary" size="sm" disabled>
              打断
            </Button>
            <Button variant="destructive" size="sm" disabled>
              <PhoneOff className="mr-1.5 h-4 w-4" aria-hidden="true" />
              挂断
            </Button>
            <div className="ml-auto flex items-center gap-4 text-[11px] text-muted-foreground">
              <span className="tnum">00:00</span>
              <span>上行 0s</span>
              <span>动作 0</span>
            </div>
          </div>
        </section>

        <aside className="panel flex min-h-[420px] flex-col rounded-lg">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="text-[13px] font-medium">开始前检查</div>
            <Badge variant="outline" className="border-status-warn/40 text-status-warn">
              待配置
            </Badge>
          </div>
          <ul className="flex flex-col gap-1 p-3">
            {CHECK_ITEMS.map((item) => (
              <li key={item.label} className="flex gap-3 rounded-md px-2 py-2.5 hover:bg-accent/60">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-[13px]">{item.label}</div>
                  <div className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                    {item.hint}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-auto border-t border-border p-4">
            <Button className="w-full" asChild>
              <Link to="/settings">填写配置</Link>
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default ConsolePage;
