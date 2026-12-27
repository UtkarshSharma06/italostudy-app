import { renderToStaticMarkup } from 'react-dom/server';
import { LogIn, Setup } from './start';

/**
 * The two screens someone without a login can open the app on. vite.config.ts draws them into the app's
 * index.html while building, so the phone shows them before it has loaded any of the app's code.
 * src/app-ui/first-screen.js picks the right one; src/lib/firstScreen.ts swaps it for the working screen.
 */
const none: any = () => undefined;
const props = (values: object): any => new Proxy(values, { get: (t: any, k) => (k in t ? t[k] : none) });

export const welcome = renderToStaticMarkup(<Setup {...props({ step: 'welcome', pct: 0, resume: false })} step="welcome" resume={false} pct={0} />);
export const login = renderToStaticMarkup(<LogIn {...props({})} busy={false} mfa={false} reset={null} email="" password="" onBack={none} />);
