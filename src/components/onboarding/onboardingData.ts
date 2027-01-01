import type { ExamConfig } from '@/config/exams';

export type OnboardingExamKey = 'cents' | 'imat' | 'bocconi' | 'tili';
export type GoalKey = 'first' | 'pass' | 'rank' | 'calm';
export type WhenKey = '1m' | '3m' | '6m' | 'tbd';
export type SeatKey = 'yes' | 'no' | 'unknown';
export type LevelKey = 'start' | 'some' | 'ready';
export type TimeKey = '30' | '60' | '120' | '180';
export type BillKey = 'quarterly' | 'monthly';

export interface QuizQuestion {
  subject: string;
  q: string;
  opts: string[];
  a: number;
  first: string;
  rest: string;
}

export interface OnboardingExamConfig {
  key: string;
  slug: string;
  /** Missing when the study planner has no plan for this exam yet. */
  studyPlanSlug?: 'cent-s' | 'imat' | 'til-i';
  name: string;
  subtitle: string;
  subjects: string[];
  quiz: QuizQuestion[];
}

export interface CountryMeta {
  iso: string;
  dial: string;
  lens: number[];
  ex: string;
  np: string;
  name: string;
}

export const ONBOARDING_CONFIG = {
  rating: '4.5',
  students: '5,200+',
  free: { perDay: 5, mocks: 1 },
  fallbackPrices: {
    INR: { sym: '₹', m: 899, q: 1999 },
    EUR: { sym: '€', m: 19, q: 39 },
    PKR: { sym: 'Rs ', m: 1999, q: 4499 },
    BDT: { sym: '৳', m: 1199, q: 2499 },
  } as Record<string, { sym: string; m: number; q: number }>,
};

const NB = '\u2011'; // non-breaking hyphen

export const ONBOARDING_EXAMS: Record<OnboardingExamKey, OnboardingExamConfig> = {
  cents: {
    key: 'cents',
    slug: 'cent-s-prep',
    studyPlanSlug: 'cent-s',
    name: `CEnT${NB}S`,
    subtitle: 'Science, engineering and economics degrees in English',
    subjects: ['Mathematics', 'Reasoning on texts and data', 'Biology', 'Chemistry', 'Physics'],
    quiz: [
      {
        subject: 'Mathematics',
        q: 'If log₂(x) = 5, what is x?',
        opts: ['10', '25', '32', '64'],
        a: 2,
        first: 'log₂(x) = 5 means 2 raised to the power 5 equals x.',
        rest: '2⁵ = 2 × 2 × 2 × 2 × 2 = 32. The common trap is 25, which comes from squaring 5 instead of raising 2 to the 5th. Rewrite every log as a power before you calculate.',
      },
      {
        subject: 'Reasoning on texts and data',
        q: 'A shop sold 120 items in March and 150 in April. By what percentage did sales increase?',
        opts: ['20%', '25%', '30%', '125%'],
        a: 1,
        first: 'Percentage change = (new − old) ÷ old.',
        rest: '(150 − 120) ÷ 120 = 30 ÷ 120 = 0.25, so 25%. Choosing 20% means dividing by 150, the new value, which is the most frequent error in data questions.',
      },
      {
        subject: 'Physics',
        q: 'A car starts from rest and reaches 20 m/s in 5 s with constant acceleration. What is its acceleration?',
        opts: ['2 m/s²', '4 m/s²', '5 m/s²', '100 m/s²'],
        a: 1,
        first: 'Acceleration = change in velocity ÷ time.',
        rest: 'a = (20 − 0) ÷ 5 = 4 m/s². 100 comes from multiplying instead of dividing. Check units: m/s divided by s gives m/s².',
      },
    ],
  },
  imat: {
    key: 'imat',
    slug: 'imat-prep',
    studyPlanSlug: 'imat',
    name: 'IMAT',
    subtitle: 'Medicine and dentistry in English',
    subjects: ['Biology', 'Chemistry', 'Physics and Maths', 'Logical reasoning', 'Reading skills'],
    quiz: [
      {
        subject: 'Biology',
        q: 'In which phase of mitosis do sister chromatids separate and move to opposite poles?',
        opts: ['Prophase', 'Metaphase', 'Anaphase', 'Telophase'],
        a: 2,
        first: 'Separation of sister chromatids defines anaphase.',
        rest: 'In metaphase the chromosomes line up at the equator; in anaphase the cohesin holding sister chromatids is cleaved and they are pulled to opposite poles by spindle fibres; telophase then re-forms the nuclear envelopes.',
      },
      {
        subject: 'Chemistry',
        q: 'What is the pH of a 0.001 mol/L solution of hydrochloric acid (HCl)?',
        opts: ['1', '2', '3', '11'],
        a: 2,
        first: 'HCl is a strong acid, so it dissociates completely: [H⁺] = 0.001 = 10⁻³ mol/L.',
        rest: 'pH = −log[H⁺] = −log(10⁻³) = 3. 11 would be the pH of a 0.001 mol/L strong base. Count the decimal places: 0.001 has the 1 in the third place, so pH 3.',
      },
      {
        subject: 'Logical reasoning',
        q: 'All doctors at the clinic are graduates. Some graduates speak Italian. Which statement must be true?',
        opts: [
          'Some doctors at the clinic speak Italian',
          'All graduates are doctors',
          'No doctor at the clinic speaks Italian',
          'None of these must be true',
        ],
        a: 3,
        first: 'Nothing links the doctors to the specific graduates who speak Italian.',
        rest: 'The Italian-speaking graduates could all be non-doctors, so ‘some doctors speak Italian’ is possible but not certain. Draw the two groups as circles: the doctor circle sits inside graduates, and the Italian circle may or may not overlap it.',
      },
    ],
  },
  bocconi: {
    key: 'bocconi',
    slug: 'Bocconi-prep',
    name: 'Bocconi test',
    subtitle: 'Bachelor degrees at Bocconi University in Milan',
    subjects: ['Mathematics', 'Reading comprehension', 'Numerical reasoning', 'Critical thinking'],
    quiz: [
      {
        subject: 'Mathematics',
        q: 'How many whole numbers satisfy x² − 6x + 5 < 0?',
        opts: ['2', '3', '4', '5', '6'],
        a: 1,
        first: 'x² − 6x + 5 = (x − 1)(x − 5), which is negative between 1 and 5.',
        rest: 'The whole numbers strictly between 1 and 5 are 2, 3 and 4, so there are 3. Counting 1 and 5 as well gives 5, but at those two values the expression is 0, not below 0.',
      },
      {
        subject: 'Numerical reasoning',
        q: 'A company’s sales were €80,000 in 2024 and €100,000 in 2025. In 2026 they fell by 10%. How much higher were sales in 2026 than in 2024?',
        opts: ['10%', '12.5%', '15%', '20%', '25%'],
        a: 1,
        first: 'Sales in 2026 were 100,000 × 0.9 = €90,000.',
        rest: '(90,000 − 80,000) ÷ 80,000 = 0.125, so 12.5%. Taking 10% away from the 25% rise gives 15%, but the two percentages have different starting values.',
      },
      {
        subject: 'Critical thinking',
        q: 'Every student who passed the course handed in the final essay. Marta handed in the final essay. What follows?',
        opts: ['Marta passed the course', 'Marta did not pass the course', 'It is not certain that Marta passed', 'Everyone who handed in the essay passed', 'Nobody failed the course'],
        a: 2,
        first: 'The essay was needed to pass, but nothing says it was enough.',
        rest: 'Someone can hand in the essay and still fail. Reading “if passed, then essay” backwards is the usual mistake in this type of question.',
      },
    ],
  },
  tili: {
    key: 'tili',
    slug: 'til-i',
    studyPlanSlug: 'til-i',
    name: `TIL${NB}I`,
    subtitle: 'Engineering at Politecnico di Torino',
    subjects: ['Mathematics', 'Logic', 'Reading comprehension', 'Physics'],
    quiz: [
      {
        subject: 'Mathematics',
        q: 'What are the solutions of x² − 5x + 6 = 0?',
        opts: ['x = 2 and x = 3', 'x = −2 and x = −3', 'x = 1 and x = 6', 'x = −1 and x = 6'],
        a: 0,
        first: 'Find two numbers that multiply to 6 and add to −5.',
        rest: '−2 and −3 work, so x² − 5x + 6 = (x − 2)(x − 3) and the roots are x = 2 and x = 3. Quick check: 2 + 3 = 5 matches −b/a, and 2 × 3 = 6 matches c/a.',
      },
      {
        subject: 'Logic',
        q: 'If it rains, the match is cancelled. The match was not cancelled. What follows?',
        opts: ['It rained', 'It did not rain', 'The match was played indoors', 'Nothing can be concluded'],
        a: 1,
        first: 'If A then B, and not B, then not A.',
        rest: 'This rule is called modus tollens. If rain always cancels the match and the match went ahead, it cannot have rained. ‘Played indoors’ adds information the statement never gave.',
      },
      {
        subject: 'Physics',
        q: 'A 2 kg object is lifted 5 m. Taking g = 10 m/s², how much gravitational potential energy does it gain?',
        opts: ['10 J', '25 J', '50 J', '100 J'],
        a: 3,
        first: 'Gravitational potential energy = m × g × h.',
        rest: 'E = 2 × 10 × 5 = 100 J. 10 J ignores g, and 50 J ignores the mass. Write the formula with units first and the arithmetic follows.',
      },
    ],
  },
};

export function examKeyFromSlug(slug?: string | null): OnboardingExamKey | undefined {
  if (!slug) return undefined;
  const s = slug.toLowerCase();
  if (s.includes('imat')) return 'imat';
  if (s.includes('bocconi')) return 'bocconi';
  if (s.includes('til-i')) return 'tili';
  if (s.includes('cent-s')) return 'cents';
  return undefined;
}

const SLUG_SUBTITLES: Record<string, string> = {
  'tolc-e': 'Economics and management degrees in Italy',
  'tolc-i': 'Engineering degrees at Italian universities',
  'sat-prep': 'Undergraduate admissions and English-taught degrees',
  'ielts-academic': 'Academic English proficiency for university entry',
};

export function resolveOnboardingExam(exam: ExamConfig): OnboardingExamConfig {
  const key = examKeyFromSlug(exam.id);
  if (key) {
    const template = ONBOARDING_EXAMS[key];
    return {
      ...template,
      slug: exam.id,
      subjects:
        template.subjects.length > 0
          ? template.subjects
          : (exam.sections || []).map((s) => s.name),
    };
  }

  const s = exam.id.toLowerCase();
  const studyPlanSlug: 'cent-s' | 'imat' | 'til-i' = s.includes('imat')
    ? 'imat'
    : s.includes('til')
      ? 'til-i'
      : 'cent-s';

  const sectionNames = (exam.sections || []).map((sec) => sec.name).filter(Boolean);
  const subjects =
    sectionNames.length > 0
      ? sectionNames
      : ['Mathematics', 'Logic', 'Reading Comprehension'];

  const modCount = sectionNames.length || 1;
  const subtitle =
    SLUG_SUBTITLES[s] ||
    `${modCount} ${modCount === 1 ? 'module' : 'modules'} · ${exam.totalQuestions} questions · ${exam.durationMinutes} min`;

  return {
    key: exam.id,
    slug: exam.id,
    studyPlanSlug,
    name: exam.name,
    subtitle,
    subjects,
    quiz: [ONBOARDING_EXAMS.tili.quiz[0], ONBOARDING_EXAMS.tili.quiz[1], ONBOARDING_EXAMS.cents.quiz[1]],
  };
}

export const GOAL_META: Record<GoalKey, { label: string; phrase: string }> = {
  first: { label: 'First-choice university', phrase: 'get into your first-choice university' },
  pass: { label: 'Pass first time', phrase: 'pass on your first attempt' },
  rank: { label: 'Top score', phrase: 'score high and rank well' },
  calm: { label: 'Confident on test day', phrase: 'walk in confident on test day' },
};

export const WHEN_META: Record<WhenKey, { label: string; weeks: number; note: string }> = {
  '1m': {
    label: 'Within a month',
    weeks: 4,
    note: 'A month is tight but doable. Your plan will put the highest-scoring topics first.',
  },
  '3m': {
    label: '1 to 3 months',
    weeks: 10,
    note: 'A good window. Enough time to cover every subject and take a mock every week.',
  },
  '6m': {
    label: '3 to 6 months',
    weeks: 18,
    note: 'A great head start. You can build strong foundations before switching to mocks.',
  },
  tbd: {
    label: 'Not decided',
    weeks: 12,
    note: 'No problem. We’ll plan for 12 weeks and you can change it anytime.',
  },
};

export const LEVEL_META: Record<LevelKey, string> = {
  start: 'Just starting',
  some: 'Some revision',
  ready: 'Nearly ready',
};

export const TIME_META: Record<TimeKey, { label: string; studyHoursBucket: string }> = {
  '30': { label: '30 min', studyHoursBucket: '5-10' },
  '60': { label: '1 hour', studyHoursBucket: '10-15' },
  '120': { label: '2 hours', studyHoursBucket: '15-20' },
  '180': { label: '3+ hours', studyHoursBucket: '20-30' },
};

// Generated from Google libphonenumber metadata (from onboarding (7).html)
const RAW_COUNTRIES: Array<[string, string, number[], string, string]> = [
  ['AC','247',[5],'40123',''],['AD','376',[6,9],'312345',''],['AE','971',[9],'501234567','0'],
  ['AF','93',[9],'701234567','0'],['AG','1',[10],'2684641234','1'],['AI','1',[10],'2642351234','1'],
  ['AL','355',[9],'672123456','0'],['AM','374',[8],'77123456','0'],['AO','244',[9],'923123456',''],
  ['AR','54',[10,11],'91123456789','0'],['AS','1',[10],'6847331234','1'],['AT','43',[7,8,9,10,11,12,13],'664123456','0'],
  ['AU','61',[9],'412345678','0'],['AW','297',[7],'5601234',''],['AX','358',[6,7,8,9,10],'412345678','0'],
  ['AZ','994',[9],'401234567','0'],['BA','387',[8,9],'61123456','0'],['BB','1',[10],'2462501234','1'],
  ['BD','880',[10],'1812345678','0'],['BE','32',[9],'450001234','0'],['BF','226',[8],'70123456',''],
  ['BG','359',[8,9],'43012345','0'],['BH','973',[8],'36001234',''],['BI','257',[8],'79561234',''],
  ['BJ','229',[10],'0195123456',''],['BL','590',[9],'690001234','0'],['BM','1',[10],'4413701234','1'],
  ['BN','673',[7],'7123456',''],['BO','591',[8],'71234567','0'],['BQ','599',[7],'3181234',''],
  ['BR','55',[10,11],'11961234567','0'],['BS','1',[10],'2423591234','1'],['BT','975',[8],'17123456',''],
  ['BW','267',[8],'71123456',''],['BY','375',[9],'294911911','8'],['BZ','501',[7],'6221234',''],
  ['CA','1',[10],'5062345678','1'],['CC','61',[9],'412345678','0'],['CD','243',[7,9],'991234567','0'],
  ['CF','236',[8],'70012345',''],['CG','242',[9],'061234567',''],['CH','41',[9],'781234567','0'],
  ['CI','225',[10],'0123456789',''],['CK','682',[5],'71234',''],['CL','56',[9],'221234567',''],
  ['CM','237',[9],'671234567',''],['CN','86',[11],'13123456789','0'],['CO','57',[10],'3211234567','0'],
  ['CR','506',[8],'83123456',''],['CU','53',[8],'51234567','0'],['CV','238',[7],'9911234',''],
  ['CW','599',[7,8],'95181234',''],['CX','61',[9],'412345678','0'],['CY','357',[8],'96123456',''],
  ['CZ','420',[9],'601123456',''],['DE','49',[10,11],'15123456789','0'],['DJ','253',[8],'77831001',''],
  ['DK','45',[8],'34412345',''],['DM','1',[10],'7672251234','1'],['DO','1',[10],'8092345678','1'],
  ['DZ','213',[9],'551234567','0'],['EC','593',[9],'991234567','0'],['EE','372',[7,8],'51234567',''],
  ['EG','20',[10],'1001234567','0'],['EH','212',[9],'650123456','0'],['ER','291',[7],'7123456','0'],
  ['ES','34',[9],'612345678',''],['ET','251',[9],'911234567','0'],['FI','358',[6,7,8,9,10],'412345678','0'],
  ['FJ','679',[7],'7012345',''],['FK','500',[5],'51234',''],['FM','691',[7],'3501234',''],
  ['FO','298',[6],'211234',''],['FR','33',[9],'612345678','0'],['GA','241',[7,8],'06031234',''],
  ['GB','44',[10],'7400123456','0'],['GD','1',[10],'4734031234','1'],['GE','995',[9],'555123456','0'],
  ['GF','594',[9],'694201234','0'],['GG','44',[10],'7781123456','0'],['GH','233',[9],'231234567','0'],
  ['GI','350',[8],'57123456',''],['GL','299',[6],'221234',''],['GM','220',[7,9],'3012345',''],
  ['GN','224',[9],'601123456',''],['GP','590',[9],'690001234','0'],['GQ','240',[9],'222123456',''],
  ['GR','30',[10],'6912345678',''],['GT','502',[8],'51234567',''],['GU','1',[10],'6713001234','1'],
  ['GW','245',[9],'955012345',''],['GY','592',[7],'6091234',''],['HK','852',[8],'51234567',''],
  ['HN','504',[8],'91234567',''],['HR','385',[8,9],'921234567','0'],['HT','509',[8],'34101234',''],
  ['HU','36',[9],'201234567','06'],['ID','62',[9,10,11,12],'812345678','0'],['IE','353',[9],'850123456','0'],
  ['IL','972',[9],'502345678','0'],['IM','44',[10],'7924123456','0'],['IN','91',[10],'8123456789','0'],
  ['IO','246',[7],'3801234',''],['IQ','964',[10],'7912345678','0'],['IR','98',[10],'9123456789','0'],
  ['IS','354',[7,9],'6111234',''],['IT','39',[9,10],'3123456789',''],['JE','44',[10],'7797712345','0'],
  ['JM','1',[10],'8762101234','1'],['JO','962',[9],'790123456','0'],['JP','81',[10],'9012345678','0'],
  ['KE','254',[9],'712123456','0'],['KG','996',[9],'700123456','0'],['KH','855',[8,9],'91234567','0'],
  ['KI','686',[8],'72001234','0'],['KM','269',[7],'3212345',''],['KN','1',[10],'8697652917','1'],
  ['KP','850',[10],'1921234567','0'],['KR','82',[9,10],'1020000000','0'],['KW','965',[8],'50012345',''],
  ['KY','1',[10],'3453231234','1'],['KZ','7',[10],'7710009998','8'],['LA','856',[9,10],'2023123456','0'],
  ['LB','961',[7,8],'71123456','0'],['LC','1',[10],'7582845678','1'],['LI','423',[7,9],'660234567','0'],
  ['LK','94',[9],'712345678','0'],['LR','231',[7,9],'770123456','0'],['LS','266',[8],'50123456',''],
  ['LT','370',[8],'61234567','0'],['LU','352',[9],'628123456',''],['LV','371',[8],'21234567',''],
  ['LY','218',[9],'912345678','0'],['MA','212',[9],'650123456','0'],['MC','377',[8,9],'612345678','0'],
  ['MD','373',[8],'62112345','0'],['ME','382',[8],'60123456','0'],['MF','590',[9],'690001234','0'],
  ['MG','261',[9],'321234567','0'],['MH','692',[7],'2351234','1'],['MK','389',[8],'72345678','0'],
  ['ML','223',[8],'65012345',''],['MM','95',[7,8,9,10],'92123456','0'],['MN','976',[8],'88123456',''],
  ['MO','853',[8],'66123456',''],['MP','1',[10],'6702345678','1'],['MQ','596',[9],'696201234','0'],
  ['MR','222',[8],'22123456',''],['MS','1',[10],'6644923456','1'],['MT','356',[8],'96961234',''],
  ['MU','230',[8],'52512345',''],['MV','960',[7],'7712345',''],['MW','265',[9],'991234567','0'],
  ['MX','52',[10],'2221234567',''],['MY','60',[9,10],'123456789','0'],['MZ','258',[9],'821234567',''],
  ['NA','264',[9],'811234567','0'],['NC','687',[6],'751234',''],['NE','227',[8],'93123456',''],
  ['NF','672',[6],'381234',''],['NG','234',[10],'8021234567','0'],['NI','505',[8],'81234567',''],
  ['NL','31',[9,11],'612345678','0'],['NO','47',[8],'40612345',''],['NP','977',[10],'9841234567','0'],
  ['NR','674',[7],'5551234',''],['NU','683',[4,7],'8884012',''],['NZ','64',[8,9,10],'211234567','0'],
  ['OM','968',[8],'92123456',''],['PA','507',[7,8],'61234567',''],['PE','51',[9],'912345678','0'],
  ['PF','689',[8],'87123456',''],['PG','675',[8],'70123456',''],['PH','63',[10],'9051234567','0'],
  ['PK','92',[10],'3012345678','0'],['PL','48',[9],'512345678',''],['PM','508',[6,9],'551234','0'],
  ['PR','1',[10],'7872345678','1'],['PS','970',[9],'599123456','0'],['PT','351',[9],'912345678',''],
  ['PW','680',[7],'6201234',''],['PY','595',[9],'961456789','0'],['QA','974',[8],'33123456',''],
  ['RE','262',[9],'692123456','0'],['RO','40',[9],'712034567','0'],['RS','381',[8,9,10],'601234567','0'],
  ['RU','7',[10],'9123456789','8'],['RW','250',[9],'720123456','0'],['SA','966',[9],'512345678','0'],
  ['SB','677',[5,7],'7421234',''],['SC','248',[7],'2510123',''],['SD','249',[9],'911231234','0'],
  ['SE','46',[9],'701234567','0'],['SG','65',[8],'81234567',''],['SH','290',[5],'51234',''],
  ['SI','386',[8],'31234567','0'],['SJ','47',[8],'41234567',''],['SK','421',[9],'912123456','0'],
  ['SL','232',[8],'25123456','0'],['SM','378',[8],'66661212',''],['SN','221',[9],'701234567',''],
  ['SO','252',[7,8,9],'71123456','0'],['SR','597',[7],'7412345',''],['SS','211',[9],'977123456','0'],
  ['ST','239',[7],'9812345',''],['SV','503',[8],'70123456',''],['SX','1',[10],'7215205678','1'],
  ['SY','963',[9],'944567890','0'],['SZ','268',[8],'76123456',''],['TA','290',[4],'8999',''],
  ['TC','1',[10],'6492311234','1'],['TD','235',[8],'63012345',''],['TG','228',[8],'90112345',''],
  ['TH','66',[9],'812345678','0'],['TJ','992',[9],'917123456',''],['TK','690',[4,5,6,7],'7290',''],
  ['TL','670',[8],'77212345',''],['TM','993',[8],'66123456','8'],['TN','216',[8],'20123456',''],
  ['TO','676',[7],'7715123',''],['TR','90',[10],'5012345678','0'],['TT','1',[10],'8682911234','1'],
  ['TV','688',[6,7],'901234',''],['TW','886',[9],'912345678','0'],['TZ','255',[9],'621234567','0'],
  ['UA','380',[9],'501234567','0'],['UG','256',[9],'712345678','0'],['US','1',[10],'2015550123','1'],
  ['UY','598',[8],'94231234','0'],['UZ','998',[9],'912345678',''],['VA','39',[9,10],'3123456789',''],
  ['VC','1',[10],'7844301234','1'],['VE','58',[10],'4121234567','0'],['VG','1',[10],'2843001234','1'],
  ['VI','1',[10],'3406421234','1'],['VN','84',[9],'912345678','0'],['VU','678',[7],'5912345',''],
  ['WF','681',[6],'821234',''],['WS','685',[7,10],'7212345',''],['XK','383',[8],'43201234','0'],
  ['YE','967',[9],'712345678','0'],['YT','262',[9],'639012345','0'],['ZA','27',[5,6,7,8,9],'711234567','0'],
  ['ZM','260',[9],'955123456','0'],['ZW','263',[9],'712345678','0'],
];

let regionNames: Intl.DisplayNames | null = null;
try {
  regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionNames = null;
}

export const ONBOARDING_COUNTRIES: CountryMeta[] = RAW_COUNTRIES.map((c) => ({
  iso: c[0],
  dial: c[1],
  lens: c[2],
  ex: c[3],
  np: c[4],
  name: regionNames?.of(c[0]) || c[0],
})).sort((a, b) => a.name.localeCompare(b.name));

export const COUNTRY_BY_ISO: Record<string, CountryMeta> = ONBOARDING_COUNTRIES.reduce(
  (acc, item) => {
    acc[item.iso] = item;
    return acc;
  },
  {} as Record<string, CountryMeta>
);

export function guessIsoFromTimezone(currencyCode?: string): string {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    tz = '';
  }
  const map: Record<string, string> = {
    'Asia/Kolkata': 'IN',
    'Asia/Calcutta': 'IN',
    'Asia/Karachi': 'PK',
    'Asia/Dhaka': 'BD',
    'Europe/Rome': 'IT',
    'Europe/London': 'GB',
    'Asia/Dubai': 'AE',
    'Asia/Tehran': 'IR',
    'Africa/Lagos': 'NG',
    'Africa/Cairo': 'EG',
    'Europe/Istanbul': 'TR',
    'Asia/Kathmandu': 'NP',
    'Asia/Colombo': 'LK',
    'Europe/Berlin': 'DE',
    'Europe/Paris': 'FR',
    'Europe/Madrid': 'ES',
    'Australia/Sydney': 'AU',
    'America/New_York': 'US',
    'America/Chicago': 'US',
    'America/Los_Angeles': 'US',
    'America/Toronto': 'CA',
    'Asia/Riyadh': 'SA',
    'Asia/Tashkent': 'UZ',
    'Asia/Almaty': 'KZ',
    'Africa/Nairobi': 'KE',
    'Africa/Accra': 'GH',
    'Asia/Baku': 'AZ',
    'Asia/Manila': 'PH',
    'Asia/Jakarta': 'ID',
  };
  const byCurrency: Record<string, string> = { INR: 'IN', PKR: 'PK', BDT: 'BD' };
  return map[tz] || (currencyCode ? byCurrency[currencyCode] : undefined) || 'IT';
}
