import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { usePricing } from '@/context/PricingContext';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { useToday } from '@/app-ui/useToday';
import { openDoubtsterIntro } from '@/lib/doubtster';
import type { GettingStartedState } from '@/lib/gettingStarted';
import StudyPlannerWidget from '@/components/StudyPlannerWidget';
import { DashboardShowcase } from '@/components/dashboard/DashboardShowcase';
import { DynamicStoreAd } from '@/components/store/DynamicStoreAd';
import { DynamicCourseAd } from '@/components/store/DynamicCourseAd';
import { Avatar, Btn, H2, Icon, IconBtn, Lk, Meter, Nums, Page, Row, Section, Seg, clock, cx, day, plural, type IconName } from './kit';
import { SubjectIcon } from './SubjectIcon';
import { BookTurner } from './BookTurner';
import { bookName, examShort, isSoon, openStore, picture, useShop } from './shop';
import './home.css';

interface Student { id: string; display_name: string; total_score: number; avatar_url?: string | null }
interface Props {
  exam?: { id: string; name: string; scoring?: { correct: number; incorrect: number; skipped: number }; total_questions?: number } | null;
  stats: { solved: number; accuracy: number; streak: number; bestStreak: number; totalActiveDays: number; mockExams: number };
  game: { xp: number; stars: number };
  lastMock?: { id: string; correct_answers: number | null; wrong_answers: number | null; skipped_answers: number | null; total_questions: number } | null;
  answeredToday: number;
  activeDates: Set<string>;
  nextMock?: { title?: string; start_time: string } | null;
  liveMock?: { title?: string; total?: number } | null;
  gettingStarted: GettingStartedState;
  mastery: { subject: string; solved: number; accuracy: number }[];
  weakest?: { subject: string; solved: number; accuracy: number } | null;
  onPractise: () => void;
  ranking: Student[];
  rankingView: 'all-time' | 'live';
  setRankingView: (v: 'all-time' | 'live') => void;
  isWeekly: boolean;
  lesson?: { title?: string } | null;
  blog?: { title: string; slug: string } | null;
  openTest?: { subject: string; section?: string; minutes: number; onResume: () => void; onDismiss: () => void } | null;
  reports: { id: string; admin_message?: string }[];
  dismissReports: () => void;
  english?: { stats: { reading: number; listening: number; writing: number; avgBand: number }; recent: any[] } | null;
}

const STEP: Record<string, string | undefined> = { practice: '/practice', mock: '/mock-exams', analytics: '/analytics' };
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** A ruler with one tick per mark of the real test, or per week to the exam. */
function Ruler({ n, at, target, left, right }: { n: number; at: number; target?: number; left: string; right: string }) {
  const pos = (v: number) => `${(v / n) * 100}%`;
  const near = target !== undefined && Math.abs(target - at) / n < 0.3;
  return (
    <div className="dk-ruler" role="img" aria-label={`${left}. ${right}`}>
      <span className="is-at" style={near && at < target! ? { right: `calc(100% - ${pos(at)} + 8px)` } : at / n > 0.8 ? { right: `calc(100% - ${pos(at)})` } : { left: pos(at) }}>{left}</span>
      <span style={target !== undefined && target / n < 0.85 ? { left: pos(target) } : { right: 0 }}>{right}</span>
      <div>{Array.from({ length: n + 1 }, (_, k) => <i key={k} className={cx(k === at ? 'at' : k === (target ?? n) ? 'to' : k < at ? 'f' : target !== undefined && k < target && 'g', k % 10 === 0 && 'ten')} />)}</div>
    </div>
  );
}

const Buy = ({ children }: { children: ReactNode }) => <div className="dk-buy">{children}</div>;

export function DeskHome(p: Props) {
  const navigate = useNavigate();
  const { user, profile } = useAuth() as any;
  const { openPricingModal, couponMessage } = usePricing();
  const { isGlobalPlus, hasPremiumAccess, practiceLimit, totalPracticeCount } = usePlanAccess();
  const t = useToday(p.activeDates);
  const shop = useShop(p.exam?.id);
  const exam = examShort(p.exam?.name);
  const free = !hasPremiumAccess;

  /* The big line: marks to the target once there is a mock to count from, weeks to the exam until then. */
  const s = p.exam?.scoring;
  const m = p.lastMock;
  const full = Math.round((m?.total_questions || 0) * (s?.correct || 1));
  const mark = m && s ? Math.max(0, (m.correct_answers || 0) * s.correct + (m.wrong_answers || 0) * s.incorrect + (m.skipped_answers || 0) * (s.skipped || 0)) : null;
  const target = Number(profile?.target_score) || Number(t.plan?.targetScore) || 0;
  const byMarks = mark !== null && target > 0 && target <= full && full >= 40;
  const gap = byMarks ? Math.ceil(target - mark!) : 0;
  const when = t.underway ? `${t.weeksLeft} ${t.weeksLeft === 1 ? 'week' : 'weeks'} left, ${day(t.plan.examDate)}` : null;

  const leftToday = Math.max(0, practiceLimit - totalPracticeCount);
  const subject = p.weakest?.subject || t.subject;
  const small = subject?.split(/ & | and | on |,/)[0].toLowerCase();
  const goal = Math.max(5, t.count);
  const book = shop.bookFor(p.weakest?.solved ? p.weakest.subject : subject);
  /* The book for the weakest subject first, then the ones the student doesn't have yet, textbooks before mock packs. */
  const isMock = (b: { title: string }) => /mock|test/i.test(b.title);
  const shelf = [...(book ? [book] : []), ...shop.books.filter((b) => b.id !== book?.id).sort((a, b) => Number(shop.has(a)) - Number(shop.has(b)) || Number(isMock(a)) - Number(isMock(b)))].filter((b) => b.images?.[0]).slice(0, 12);
  const bookLabel = (b: (typeof shelf)[number]) => {
    if (shop.has(b)) return 'In your books';
    const sub = p.mastery.find((x) => x.solved > 0 && shop.bookFor(x.subject)?.id === b.id);
    if (b.id === book?.id) return p.weakest?.solved ? `${p.weakest.subject}, your lowest subject` : 'For your first weeks';
    return sub ? `You’re at ${sub.accuracy}%` : b.is_bundle ? 'All in one' : isMock(b) ? 'Mock tests' : 'For the theory';
  };
  const globalPlan = shop.plan('global');
  const month = globalPlan?.cycles?.find((c) => c.durationUnit === 'months' && c.durationValue === 1);
  const quarter = globalPlan?.cycles?.find((c) => c.durationUnit === 'months' && c.durationValue === 3);
  const best = quarter || month;
  const bestCost = best && shop.local(best.price, best.regionalPrices);

  const strip: [IconName, string, string, string, () => void][] = [];
  if (p.gettingStarted.completedCount < 4) {
    const next = p.gettingStarted.nextStep;
    strip.push(['ok', 'Your first steps', next ? `Next: ${next.title.toLowerCase()}` : 'All done', `${p.gettingStarted.completedCount} of 4`, () => navigate((next && STEP[next.id]) || '/practice')]);
  }
  strip.push(p.liveMock
    ? ['clock', p.liveMock.title || `${exam} mock`, 'Open now', 'Enter', () => navigate('/mock-exams')]
    : p.nextMock
      ? ['clock', p.nextMock.title || `${exam} mock`, `${day(p.nextMock.start_time, { weekday: 'long', day: 'numeric', month: 'long' })}, ${clock(p.nextMock.start_time)}`, 'See it', () => navigate('/mock-exams', { state: { tab: 'upcoming' } })]
      : ['clock', 'Mock tests', `Full ${exam} tests with the real timing`, 'Open', () => navigate('/mock-exams')]);
  strip.push(t.plan
    ? ['cal', 'Study plan', t.underway ? `Week ${t.week} of ${t.weeks}` : 'The exam date has passed', 'Open', () => navigate('/study-planner')]
    : ['cal', 'Study plan', 'Set your exam date and get a day by day plan', 'Make one', () => navigate('/study-planner')]);
  if (strip.length < 3) strip.push(p.stats.streak > 0
    ? ['flag', `${p.stats.streak} day streak`, t.days.find((d) => d.today)?.done ? 'Today counts already' : `Practise today to make it ${p.stats.streak + 1}`, 'Practise', () => navigate('/practice')]
    : ['play', p.lesson?.title || 'Video courses', p.lesson ? 'The last lesson you opened' : 'Short lessons, section by section', p.lesson ? 'Go on' : 'See them', () => navigate('/courses')]);

  /* Global Plus, item by item, at the shop's own prices. */
  const plus = shop.plan('global_plus');
  const year = plus?.cycles?.[0];
  const lines = plus ? (plus.includedProductIds || []).map((id) => shop.books.find((b) => b.id === id)).filter(Boolean).map((b) => ({ key: b!.id, img: b!.images?.[0], title: bookName(b!)[0].replace(/\s*20\d\d/, ''), sub: bookName(b!)[1], ...shop.local(Number(b!.price)) })) : [];
  if (plus && plus.autoIncludeAllCourses !== false && shop.courses.length) {
    const each = shop.courses.map((c) => shop.local(shop.cost(c), c.regional_prices));
    const soon = shop.courses.filter((c) => isSoon(c.launch_date)).length;
    lines.push({ key: 'courses', img: shop.courses.find((c) => !isSoon(c.launch_date))?.thumbnail_url || shop.courses[0].thumbnail_url || undefined, title: plural(shop.courses.length, 'video course'), sub: soon ? `${soon === shop.courses.length ? 'All' : soon} coming soon` : 'All open now', ...each[0], amount: each.reduce((a, x) => a + x.amount, 0), text: '' });
    lines[lines.length - 1].text = shop.sum(lines[lines.length - 1].amount, each[0].currency);
  }
  const yearCost = year && shop.local(year.price, year.regionalPrices || plus?.regionalPrices);
  const one = lines.length && lines.every((l) => l.currency === lines[0].currency && l.currency === yearCost?.currency) ? lines.reduce((a, l) => a + l.amount, 0) : 0;
  const receipt = !isGlobalPlus && plus && yearCost && lines.length > 0 && (
    <section className="dk-receipt">
      <div>
        <p>{plus.name}</p>
        <h2>Everything for the {exam}. Paid once.</h2>
        <p>{free ? 'No daily limit, every mock, and all of this for a full year.' : 'You keep all of Global for a full year, and these come with it.'}</p>
        <div className="dk-big">{yearCost.text}<span>for one year</span></div>
        <Buy><Btn white lg onClick={openPricingModal}>Get {plus.name}</Btn>{couponMessage?.trim() && <span>{/\s/.test(couponMessage.trim()) ? couponMessage : <>Code <b>{couponMessage.trim()}</b> works at checkout</>}</span>}</Buy>
      </div>
      <div className="dk-paper">
        {lines.map((l) => <div key={l.key}>{l.img && <img src={picture(l.img, 120)} alt="" loading="lazy" />}<p><b>{l.title}</b>{l.sub}</p><span>{l.text}</span></div>)}
        {one > yearCost.amount && <><div className="is-sum"><p>Bought one by one</p><s>{shop.sum(one, yearCost.currency)}</s></div><div className="is-sum is-all"><p><b>With {plus.name}</b></p><strong>{yearCost.text}</strong></div></>}
      </div>
    </section>
  );
  const lesson = <DashboardShowcase examName={p.exam?.name} userId={user?.id} />;

  return (
    <Page className="dk-home">
      {p.openTest && <Notice icon="clock" title={p.openTest.subject} sub={[p.openTest.section, `${p.openTest.minutes} min left`].filter(Boolean).join(', ')} action="Go on with it" onAction={p.openTest.onResume} onHide={p.openTest.onDismiss} />}
      {p.reports.length > 0 && <Notice icon="ok" title={p.reports.length === 1 ? 'The question you reported is fixed' : `${p.reports.length} questions you reported are fixed`} sub={p.reports.length === 1 ? p.reports[0].admin_message : undefined} action="See" onAction={() => navigate('/bookmarks')} onHide={p.dismissReports} />}

      <div className="dk-hero">
        <h1>{byMarks ? (gap > 0 ? `${plural(gap, 'mark')} to your target` : 'You’re past your target') : t.underway ? `${plural(t.weeksLeft, 'week')} to your exam` : 'When is your exam?'}</h1>
        <p>{byMarks ? <>{when && <span>{when}</span>}<Lk onClick={() => navigate('/study-planner')}>{when ? 'Change' : 'Set your exam date'}</Lk></> : t.underway ? <><span>{exam}, {day(t.plan.examDate, { day: 'numeric', month: 'long', year: 'numeric' })}</span><Lk onClick={() => navigate('/study-planner')}>Change</Lk></> : <Lk onClick={() => navigate('/study-planner')}>Set the date</Lk>}</p>
      </div>
      {byMarks
        ? <Ruler n={full} at={Math.round(mark!)} target={Math.round(target)} left={`You, ${+mark!.toFixed(2)}`} right={`Target, ${target}`} />
        : t.underway
          ? <Ruler n={100} at={Math.min(96, Math.round(((t.week - 0.5) / t.weeks) * 100))} left="Today" right={`Exam, ${day(t.plan.examDate)}`} />
          : <Ruler n={100} at={0} left="Today" right="Exam day" />}

      <div className="dk-duo">
        {free ? (
          <div className="dk-now">
            <div><p>Today</p><h3>{leftToday > 0 ? `${plural(leftToday, 'free question')} left` : 'Done for today'}</h3><p>{leftToday > 0 ? `Next one: ${small || 'your weakest subject'}.` : 'New free questions tomorrow.'}</p></div>
            <div className="dk-five" aria-hidden="true">{Array.from({ length: Math.min(10, practiceLimit) }, (_, k) => <i key={k} className={k < totalPracticeCount ? 'd' : ''}>{k < totalPracticeCount && <Icon n="ok" s={22} w={2.6} />}</i>)}</div>
            {leftToday > 0 ? <Btn white lg onClick={p.onPractise}>Answer question {Math.min(practiceLimit, totalPracticeCount + 1)}</Btn> : <Btn white lg onClick={openPricingModal}>Practise without the limit</Btn>}
          </div>
        ) : (
          <div className="dk-now">
            <div><p>Today</p><h3>10 {small} questions</h3><p>{p.weakest?.solved ? `${p.weakest.subject} is your lowest subject, ${p.weakest.accuracy}% right.` : 'Answer ten to see where you stand.'}</p></div>
            <div className="dk-goal"><span aria-hidden="true">{Array.from({ length: 24 }, (_, k) => <i key={k} className={k < Math.round((Math.min(goal, p.answeredToday) / goal) * 24) ? 'd' : ''} />)}</span><p>{p.answeredToday >= goal ? `${p.answeredToday} answered today, goal done` : `${p.answeredToday} of ${goal} answered for today’s goal`}</p></div>
            <Btn white lg onClick={p.onPractise}>Start, about 15 min</Btn>
          </div>
        )}
        {free && best && bestCost ? (
          <div className="dk-card is-plan"><div>
            <p>{globalPlan!.name}</p><h3>Practise without the daily limit</h3>
            <ul>{['Every full mock, with your rank', 'Every answer explained', `Seat alerts for the ${exam}`].map((x) => <li key={x}><Icon n="ok" s={19} w={2.3} />{x}</li>)}</ul>
            <Buy><strong>{bestCost.text}<small>{quarter ? 'for 3 months' : 'a month'}</small></strong><Btn onClick={openPricingModal}>Get {globalPlan!.name}</Btn></Buy>
            {quarter && month && <small>Or {shop.text(month.price, month.regionalPrices)} month by month</small>}
          </div></div>
        ) : shelf.length ? (
          <BookTurner books={shelf} has={shop.has} price={shop.price} label={bookLabel} />
        ) : (
          <div className="dk-card"><img src="/desk/reasoning-on-texts-and-data.webp" alt="" className="is-art" /><div><p>Mock tests</p><h3>Sit a full {exam}</h3><p>The same number of questions and minutes as the real one.</p><Buy><Btn onClick={() => navigate('/mock-exams')}>See the mocks</Btn></Buy></div></div>
        )}
      </div>

      <div className="dk-tri">{strip.slice(0, 3).map(([icon, title, sub, act, go]) => <div key={title}><Icon n={icon} s={24} /><p><b>{title}</b>{sub}</p><Lk onClick={go}>{act}</Lk></div>)}</div>

      {free ? <>{lesson}{receipt}</> : <>{receipt}{lesson}</>}

      <section className="dk-sec dk-two">
        <div>
          <H2 right={<Lk onClick={() => navigate('/analytics')}>See analytics</Lk>}>{p.weakest?.solved ? 'Subjects, weakest first' : 'Subjects'}</H2>
          {p.mastery.length ? [...p.mastery].sort((a, b) => Number(b.solved > 0) - Number(a.solved > 0) || a.accuracy - b.accuracy).map((x) => {
            const b = shop.bookFor(x.subject);
            const own = shop.has(b);
            return (
              <div key={x.subject} className="dk-row dk-subj">
                <SubjectIcon name={x.subject} />
                <p className="dk-row-t"><b>{x.subject}</b><small>{b ? <Lk onClick={() => (own ? navigate('/bookstore') : openStore(b))}>{own ? 'Book in your library' : `Textbook, ${shop.price(b)}`}</Lk> : `${x.solved} solved`}</small></p>
                <Meter v={x.accuracy} n={36} w={150} /><strong className="dk-num">{x.solved ? `${x.accuracy}%` : 'New'}</strong>
                <Btn q sm onClick={() => navigate(`/start-test?subject=${encodeURIComponent(x.subject)}&count=10`)}>Practise</Btn>
              </div>
            );
          }) : <p className="dk-mut">Solve a few questions and your subjects show up here.</p>}
        </div>
        <div>
          <H2 right={<Seg label="Ranking" value={p.rankingView} onPick={p.setRankingView} items={[{ id: 'all-time', label: p.isWeekly ? 'Week' : 'All time' }, { id: 'live', label: 'Mock' }]} />}>Top students</H2>
          {p.ranking.length ? p.ranking.slice(0, 7).map((x, k) => (
            <button key={x.id} type="button" className={cx('dk-rank', x.id === user?.id && 'is-me')} onClick={() => navigate(`/student/${x.id}`)}>
              <span className="dk-num">{k + 1}</span><Avatar src={x.avatar_url} name={x.display_name} /><b>{x.id === user?.id ? 'You' : x.display_name}</b><strong className="dk-num">{x.total_score.toLocaleString('en')}</strong>
            </button>
          )) : <p className="dk-mut" style={{ paddingTop: 10 }}>{p.rankingView === 'live' ? 'No mock is running right now.' : 'Nobody has solved a question this week yet.'}</p>}
        </div>
      </section>

      <DynamicStoreAd placementId="dashboard-bottom" />
      <DynamicCourseAd placementId="dashboard-courses" />

      <section className="dk-sec dk-two">
        <div>
          <StudyPlannerWidget examType={p.exam?.id} />
      <Section title="More">
            {p.blog && <Row lead={<Icon n="blog" s={24} />} title={p.blog.title} sub="Newest on the blog" onClick={() => window.open(`https://italostudy.com/blog/${p.blog!.slug}`, '_blank', 'noopener,noreferrer')} />}
            <Row lead={<Icon n="users" s={24} />} title="WhatsApp group" sub="Study with other students" onClick={() => window.open('https://chat.whatsapp.com/JZxQCS4A4ZO8k7bOEMYtTz', '_blank')} />
            <Row lead={<img src="/doubtster-icon.svg" alt="" width={26} height={26} style={{ borderRadius: 7 }} />} title="Doubtster" sub="Step-by-step answers and short videos. Coming soon." onClick={() => openDoubtsterIntro()} />
          </Section>
        </div>
        <div>
          <H2 right={plural(p.stats.streak, 'day') + ' in a row'}>This week</H2>
          <div className="dk-week">{t.days.map((d, k) => <div key={k} className={cx(d.done && 'done', d.today && 'now')}><small aria-hidden="true">{DAYS[k]}</small><i>{d.date}</i>{d.done && <span className="sr-only">practised</span>}</div>)}</div>
          <div className="dk-facts">
            {([['Questions solved', p.stats.solved], ['Answers right', `${p.stats.accuracy}%`], ['Mocks taken', p.stats.mockExams], ['Best streak', plural(p.stats.bestStreak, 'day')], ['Days practised', p.stats.totalActiveDays], ['Points', p.game.xp], ['Stars', p.game.stars]] as const).map(([a, b]) => <p key={a}>{a}<b>{typeof b === 'number' ? b.toLocaleString('en') : b}</b></p>)}
          </div>
        </div>
      </section>

      {p.english && (
        <Section title="Your English" right={<Lk onClick={() => navigate('/writing/history')}>Writing history</Lk>}>
          <Nums items={[{ n: p.english.stats.reading, t: 'reading' }, { n: p.english.stats.listening, t: 'listening' }, { n: p.english.stats.writing, t: 'writing' }, { n: p.english.stats.avgBand || '–', t: 'average band' }]} />
          <div style={{ marginTop: 18 }}>{p.english.recent.map((e) => <Row key={e.id} title="Writing" sub={day(e.created_at)} right={<strong>{e.status === 'completed' && e.writing_feedback?.[0] ? `Band ${e.writing_feedback[0].overall_score}` : 'Being marked'}</strong>} />)}</div>
        </Section>
      )}

    </Page>
  );
}

const Notice = ({ icon, title, sub, action, onAction, onHide }: { icon: IconName; title: string; sub?: string; action: string; onAction: () => void; onHide: () => void }) => (
  <div className="dk-notice"><Icon n={icon} s={22} w={2} /><p><b>{title}</b>{sub}</p><Btn sm onClick={onAction}>{action}</Btn><IconBtn n="x" label="Hide" onClick={onHide} s={18} /></div>
);
