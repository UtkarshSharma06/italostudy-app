import type { ReactNode } from 'react';

/* Screens that can show before, or instead of, the rest of the desktop site. No stylesheet of their own: these parts are also in the phone build. */
const face = "font-['Instrument_Flight','Instrument_Sans',system-ui,sans-serif]";
const btn = 'inline-flex h-12 items-center justify-center rounded-full px-6 text-[16px] font-semibold transition-colors disabled:opacity-50';

export const AloneBtn = ({ children, soft, onClick, disabled }: { children: ReactNode; soft?: boolean; onClick: () => void; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className={`${btn} ${soft ? 'bg-[#f0eef6] text-[#14102a] hover:bg-[#e6e3ef] dark:bg-[#241f35] dark:text-[#f4f2fa] dark:hover:bg-[#2e2842]' : 'bg-[#5a2fe0] text-white hover:bg-[#4a22c8] dark:bg-[#9b7dff] dark:text-[#120a2b] dark:hover:bg-[#b09aff]'}`}>{children}</button>
);

/** One thing to say, on a page of its own. */
export const Alone = ({ title, children, actions, foot, over }: { title: ReactNode; children?: ReactNode; actions?: ReactNode; foot?: ReactNode; over?: boolean }) => (
  <div className={`${over ? 'fixed inset-0 z-[9999] overflow-y-auto' : 'min-h-screen'} ${face} flex flex-col bg-white p-10 text-[#14102a] antialiased dark:bg-[#0e0b18] dark:text-[#f4f2fa]`} role={over ? 'dialog' : undefined} aria-modal={over || undefined}>
    <img src="/logo.webp" alt="ItaloStudy" className="h-9 w-auto self-start object-contain dark:brightness-0 dark:invert" />
    <div className="m-auto w-full max-w-[560px] py-10">
      <h1 className="text-[46px] font-semibold leading-[52px] tracking-[-0.04em]">{title}</h1>
      {children && <div className="mt-4 text-[19px] leading-[29px] text-[#676279] dark:text-[#a09ab3]">{children}</div>}
      {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
      {foot && <div className="mt-10 text-[16px] text-[#676279] dark:text-[#a09ab3]">{foot}</div>}
    </div>
  </div>
);

/** A line at the bottom of the window about the connection. */
export const Line = ({ bad, children }: { bad?: boolean; children: ReactNode }) => (
  <div role="status" className={`${face} fixed bottom-6 left-1/2 z-[9999] flex h-12 -translate-x-1/2 items-center gap-3 rounded-full bg-[#14102a] px-5 text-[16px] font-medium text-white shadow-[0_18px_50px_-12px_rgba(20,16,42,.45)] dark:bg-[#f4f2fa] dark:text-[#14102a]`}>
    <i className={`h-2.5 w-2.5 rounded-full ${bad ? 'bg-[#f0a85a]' : 'bg-[#4cc795]'}`} />{children}
  </div>
);
