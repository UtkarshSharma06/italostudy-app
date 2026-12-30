import type { ReactNode } from 'react';

/* Shown before the desktop styles have arrived, so it carries its own. */
const bar = (w: number | string, h: number, r = 12, m = 0) => <div className="bg-[#f1eff6] dark:bg-[#1a1627]" style={{ width: w, height: h, borderRadius: r, marginBottom: m }} />;

export const DeskLoading = () => (
  <div role="status" aria-label="Loading" data-app-loading style={{ padding: '14px 56px 64px', maxWidth: 1360, margin: '0 auto', width: '100%' }}>
    {bar(320, 46, 14, 32)}
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginBottom: 40 }}>{bar('100%', 230, 28)}{bar('100%', 230, 28)}</div>
    {[0, 1, 2, 3].map((k) => <div key={k}>{bar('100%', 56, 14, 14)}</div>)}
  </div>
);
export const DeskSkeleton = ({ children }: { children?: ReactNode }) => (
  <div data-app-loading className="bg-white dark:bg-[#0e0b18]" style={{ display: 'flex', minHeight: '100vh' }}>
    <div className="bg-[#f8f7fb] dark:bg-[#0a0812]" style={{ width: 240, flex: 'none', height: '100vh', padding: '24px 24px' }}>
      <img src="/logo.webp" alt="ItaloStudy" width={128} className="dark:brightness-0 dark:invert" style={{ marginBottom: 72 }} />
      {[110, 90, 120, 84, 96, 130].map((w, k) => <div key={k}>{bar(w, 14, 7, 22)}</div>)}
    </div>
    <div style={{ flex: 1, minWidth: 0, paddingTop: 68 }}>{children ?? <DeskLoading />}</div>
  </div>
);
