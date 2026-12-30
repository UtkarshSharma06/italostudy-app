import { Icon } from './kit';
import './getApp.css';

const POINTS = ['Practice and mocks, with your timer and marks', 'Lessons that remember where you stopped', 'Your books, ready to read'];

/** Where the phone app will be. */
export const GetApp = () => (
  <div className="dk dk-ga">
    <main>
      <a href="/"><img src="/logo.webp" alt="ItaloStudy" /></a>
      <div>
        <h1>ItaloStudy on your phone</h1>
        <p>The same account, plan and progress as on this computer.</p>
        <div className="b"><span>Google Play, coming soon</span><span>App Store, coming soon</span></div>
        <ul>{POINTS.map((t) => <li key={t}><Icon n="ok" s={22} w={2} />{t}</li>)}</ul>
      </div>
      <p className="t">Until then, open <b>app.italostudy.com</b> in your phone’s browser.</p>
    </main>
    <aside><div><img src="/desk/app-home.webp" alt="The home screen of the ItaloStudy app" width={780} height={1624} /></div></aside>
  </div>
);
