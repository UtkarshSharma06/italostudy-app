import { APP_UI } from '@/lib/nativeApp';

/**
 * The desktop site has its own look (src/desk). A few pages are shared with the phone site, so they ask here
 * which one they are drawing. App.tsx sets this before any page renders; the phone site and the app never see it.
 */
let desk = false;
export const isDesk = () => desk;

/** The side menu and top bar, fetched as soon as we know this is a computer. The app build leaves them out. */
export const loadFrame = (): Promise<{ default: React.ComponentType<import('./Frame').FrameProps> }> =>
  APP_UI ? Promise.resolve({ default: () => null }) : import('./Frame').then((m) => ({ default: m.Frame }));

export const setDesk = (on: boolean) => {
  desk = on && !APP_UI;
  document.documentElement.classList.toggle('desk', desk);
  if (desk) loadFrame().catch(() => {});
};
