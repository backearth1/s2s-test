import { KeyRound, SlidersHorizontal } from 'lucide-react';

const SettingsPage = () => {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1100px] flex-col gap-5 px-4 py-6 lg:px-6">
      <header>
        <h1 className="font-display text-[24px] font-semibold">配置</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          凭证只保存在服务端，页面不会回显明文。
        </p>
      </header>

      <section className="panel rounded-lg p-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-[14px] font-medium">服务凭证</h2>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          需要 Vidu API Key、阿里云百炼 DashScope API Key 与业务空间 ID。
        </p>
      </section>

      <section className="panel rounded-lg p-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-[14px] font-medium">默认参数</h2>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
          引擎、形象、音色与人设将在下一次会话生效。
        </p>
      </section>
    </div>
  );
};

export default SettingsPage;
