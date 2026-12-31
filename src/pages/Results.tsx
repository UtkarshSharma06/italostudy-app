import { isBocconi, lowestNote, markOf } from '@/lib/bocconi';
import { examShort } from '@/desk/shop';
import { isDesk } from '@/desk/on';
import { Btn } from '@/desk/kit';
import { MockResult, PracticeResult } from '@/desk/practice';
import { Notice, Opening } from '@/desk/test';
import { APP_UI, PURCHASES_ENABLED } from '@/lib/nativeApp';
import { Preparing, Message, Btn as AppBtn, Cta } from '@/app-ui/kit';
import { ResultScreen, Solutions } from '@/app-ui/practice';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import DiagramRenderer from '@/components/DiagramRenderer';
import QuestionMedia from '@/components/QuestionMedia';
import { MediaContent, DiagramData } from '@/types/test';
import Layout from '@/components/Layout';
import {
  ArrowLeft,
  CheckCircle,
  XCircle,
  MinusCircle,
  Clock,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Target,
  X,
  ShieldCheck,
  Zap,
  Lock,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useExam } from '@/context/ExamContext';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { MathText } from '@/components/MathText';
import { UpgradeModal } from '@/components/UpgradeModal';
import { ReportQuestionDialog } from '@/components/ReportQuestionDialog';
import TrustpilotReviewModal from '@/components/TrustpilotReviewModal';
import SolutionsViewer from '@/components/SolutionsViewer';
import { generateResultReportPDF } from '@/utils/resultReportGenerator';
import { cn } from '@/lib/utils';
import { usePricing } from '@/context/PricingContext';
import { ResultShowcase } from '@/components/dashboard/ResultShowcase';

interface Question {
  id: string;
  question_number: number;
  question_text: string;
  options: string[];
  correct_index: number;
  user_answer: number | null;
  explanation: string | null;
  topic: string | null;
  difficulty: string;
  diagram: DiagramData | null;
  media?: MediaContent | null;
  time_spent_seconds: number | null;
  section_name?: string | null;
  subject?: string | null;
  master_question_id?: string;
  practice_question_id?: string | null;
  session_question_id?: string | null;
  source_table?: string;
  is_reported?: boolean;
  passage?: string;
}

interface TestResult {
  id: string;
  subject: string;
  topic: string | null;
  difficulty: string;
  total_questions: number;
  score: number;
  correct_answers: number;
  wrong_answers: number;
  skipped_answers: number;
  time_taken_seconds: number;
  time_limit_minutes: number;
  completed_at: string;
  test_type: string | null;
  exam_type: string | null;
  proctoring_status: string | null;
  violation_count: number | null;
  is_ranked?: boolean;
  is_mock?: boolean;
  session_id?: string | null;
}

const formatTime = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(s).padStart(2, '0')}`.replace(/:\d+$/, `:${String(s).padStart(2, '0')}`);
};

const formatHMS = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

// ─── Circular Score Ring ──────────────────────────────────────────────────────
function ScoreRing({ score, max, color = '#6366f1' }: { score: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(score / max, 1) : 0;
  const r = 28;
  const circ = 2 * Math.PI * r;
  return (
    <div className="relative w-16 h-16 flex items-center justify-center">
      <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="#e2e8f0" strokeWidth="5" />
        <circle
          cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="5"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - pct)}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s ease' }}
        />
      </svg>
      <span className="absolute text-sm font-black text-slate-800 dark:text-slate-100">{score}</span>
    </div>
  );
}



// ─── Main Component ───────────────────────────────────────────────────────────
export default function Results({ hideLayout = false }: { hideLayout?: boolean }) {
  const { testId, id } = useParams<{ testId?: string; id?: string }>();
  const effectiveTestId = testId || id;
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { activeExam, allExams } = useExam();
  const { toast } = useToast();
  const { hasPremiumAccess } = usePlanAccess();
  const { openPricingModal } = usePricing();

  const [test, setTest] = useState<TestResult | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [rawScore, setRawScore] = useState<number | null>(null);
  const [testConfig, setTestConfig] = useState<any>(null);
  const [rankings, setRankings] = useState<{ user_rank: number; total_participants: number; leaderboard: any[] } | null>(null);
  const [userAttempts, setUserAttempts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'summary' | 'leaderboard'>('summary');
  const [showSolutions, setShowSolutions] = useState(() => new URLSearchParams(window.location.search).has('solutions'));
  const [canViewExplanations, setCanViewExplanations] = useState(false);
  const premiumRef = useRef(hasPremiumAccess);
  premiumRef.current = hasPremiumAccess;
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isSessionLive, setIsSessionLive] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [avgData, setAvgData] = useState<{ correct: number; incorrect: number; skipped: number; score: number } | null>(null);
  const [sessionTitle, setSessionTitle] = useState<string | null>(null);

  useEffect(() => {
    if (effectiveTestId) fetchResults();
  }, [effectiveTestId]);

  // Real-time leaderboard polling every 30 seconds
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    if (!test || !(test.test_type === 'mock' || test.is_mock)) return;
    const fetchRankings = async () => {
      try {
        // Always pass p_session_id (null = exam-wide) to avoid PostgreSQL overload ambiguity
        const rpcParams = { p_exam_type: test.exam_type, p_session_id: test.session_id || null };
        const { data: lbData, error: lbError } = await (supabase as any)
          .rpc('get_mock_leaderboard', rpcParams);
        if (!lbError && lbData && Array.isArray(lbData) && lbData.length > 0) {
          const myEntry = lbData.find((e) => e.user_id === (user ? user.id : ''));
          setRankings({
            user_rank: myEntry ? myEntry.rank : 0,
            total_participants: lbData.length,
            leaderboard: lbData,
          });
        }
      } catch (e) {
        console.warn('Rankings poll error:', e);
      }
    };
    interval = setInterval(fetchRankings, 30000);
    return () => { if (interval) clearInterval(interval); };
  }, [test, user]);

  // The plan can be known a moment after the questions: bring the explanations in then.
  useEffect(() => {
    if (!hasPremiumAccess || !effectiveTestId || !questions.length) return;
    setCanViewExplanations(true);
    if (questions.some((q) => q.explanation !== undefined)) return;
    let live = true;
    (supabase as any).from('questions').select('id, explanation').eq('test_id', effectiveTestId).then(({ data }: any) => {
      if (!live || !data?.length) return;
      const text = new Map(data.map((d: any) => [d.id, d.explanation]));
      setQuestions((all) => all.map((q) => ({ ...q, explanation: (text.get(q.id) as string) ?? null })));
    });
    return () => { live = false; };
  }, [hasPremiumAccess, effectiveTestId, questions]);

  // checkExpertAccess logic moved into fetchResults to ensure it runs before fetching questions
  // to properly gate the data fetch


  const checkReviewEligibility = async () => {
    if (!user) return;
    try {
      const { data: tracking } = await (supabase as any).from('user_review_tracking').select('*').eq('user_id', user.id).maybeSingle();
      const now = Date.now();
      const thirty = 30 * 24 * 60 * 60 * 1000;
      if (tracking) {
        if (tracking.last_review_prompt_at && now - new Date(tracking.last_review_prompt_at).getTime() < thirty) return;
        if (tracking.last_review_submitted_at && now - new Date(tracking.last_review_submitted_at).getTime() < thirty) return;
      }
      const { count } = await supabase.from('tests').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'completed');
      if (count && count >= 3) setShowReviewModal(true);
    } catch {
      const last = localStorage.getItem('trustpilot_last_prompt');
      if (!last || Date.now() - parseInt(last) > 30 * 24 * 60 * 60 * 1000) setShowReviewModal(true);
    }
  };

  const fetchResults = async () => {
    if (!effectiveTestId) return;
    setLoading(true);
    setIsSessionLive(false);
    setSessionTitle(null);
    setRankings(null);
    setAvgData(null);
    const { data: testData } = await (supabase as any)
      .from('tests').select('*').eq('id', effectiveTestId).maybeSingle();

    if (!testData) { setLoading(false); return; }
    setTest(testData as TestResult);

    // ── Strict exam config resolution for Section Wise Performance ──
    // CRITICAL: Never fall back to the user's activeExam (different exam = wrong section names).
    // Try exact slug match first, then partial match, then section-count heuristic.
    let examConfig: any = null;
    if (testData.exam_type) {
      // 1. Exact slug match (e.g., 'imat', 'cent-s-prep')
      examConfig = allExams[testData.exam_type];
      // 2. Partial slug match (e.g., test has 'imat' but exam slug is 'imat-2025')
      if (!examConfig) {
        const typeKey = testData.exam_type.toLowerCase();
        examConfig = Object.values(allExams).find((e: any) =>
          e.id?.toLowerCase() === typeKey ||
          e.id?.toLowerCase().startsWith(typeKey) ||
          typeKey.startsWith(e.id?.toLowerCase())
        ) || null;
      }
    }
    // 3. If still null (unknown exam_type), fall back to first exam only as last resort
    if (!examConfig) examConfig = Object.values(allExams)[0] || null;

    if (examConfig?.sections) {
      const isCents = testData.exam_type?.includes('cent-s');
      if (isCents && (testData.time_limit_minutes <= 110 || (testData.total_questions > 0 && testData.total_questions <= 55))) {
        examConfig = {
          ...examConfig,
          durationMinutes: 110,
          totalQuestions: 55,
          sections: examConfig.sections.filter((s: any) => !s.name.toLowerCase().includes('reading') && !s.name.toLowerCase().includes('comprehension'))
        };
      }
    }
    setTestConfig(examConfig);

    // Fetch rankings for mock/ranked tests
    const isMockTest = testData.test_type === 'mock' || testData.is_mock;
    
    // Fetch user attempts for dropdown — all attempts of same mock (live + practice)
    // Scope by session_id (best), or fallback to subject match, or show only this test.
    let attemptsData: any[] = [];
    if (isMockTest) {
      let attemptsQuery = (supabase as any)
        .from('tests')
        .select('id, completed_at, score, correct_answers, is_ranked, session_id, subject')
        .eq('user_id', user?.id)
        .eq('exam_type', testData.exam_type)
        .eq('status', 'completed')
        .or('test_type.eq.mock,is_mock.eq.true');

      if (testData.session_id) {
        // Best: scope strictly to this session — shows ALL live + practice attempts of same mock
        attemptsQuery = attemptsQuery.eq('session_id', testData.session_id);
      } else if (testData.subject && testData.subject !== 'All Subjects' && testData.subject !== 'International Mock') {
        // Fallback: match by mock subject name
        attemptsQuery = attemptsQuery.eq('subject', testData.subject);
      } else {
        // Last resort: only show this single attempt
        attemptsQuery = attemptsQuery.eq('id', effectiveTestId);
      }

      const { data: attempts } = await attemptsQuery.order('completed_at', { ascending: false });
      if (attempts) attemptsData = attempts;
    }
    setUserAttempts(attemptsData);

    if (effectiveTestId && isMockTest) {
      try {
        // ── Rankings via SECURITY DEFINER function (bypasses RLS) ──
        // Scope to specific mock session if available
        // Always pass p_session_id (null = exam-wide) to avoid PostgreSQL overload ambiguity
        const rpcParams = { p_exam_type: testData.exam_type, p_session_id: testData.session_id || null };
        const { data: lbData, error: lbError } = await (supabase as any)
          .rpc('get_mock_leaderboard', rpcParams);
        
        if (lbError) {
          console.warn('Leaderboard RPC error:', lbError);
        } else if (lbData && Array.isArray(lbData) && lbData.length > 0) {
          const myEntry = lbData.find((e: any) => e.user_id === user?.id);
          setRankings({
            user_rank: myEntry?.rank || 0,
            total_participants: lbData.length,
            leaderboard: lbData,
          });
          // Compute global average from all participants' best attempts
          const cnt = lbData.length;
          if (cnt > 0) {
            setAvgData({
              correct: Math.round(lbData.reduce((s: number, t: any) => s + (t.correct_answers || 0), 0) / cnt),
              incorrect: Math.round(lbData.reduce((s: number, t: any) => s + (t.wrong_answers || 0), 0) / cnt),
              skipped: Math.round(lbData.reduce((s: number, t: any) => s + (t.skipped_answers || 0), 0) / cnt),
              score: Math.round(lbData.reduce((s: number, t: any) => s + (t.score || 0), 0) / cnt * 10) / 10,
            });
          }
        }
      } catch (e) {
        console.warn('Rankings fetch error:', e);
      }

      // Compute Average from leaderboard (all students' best attempts, bypasses RLS)
      // This is set inside the lbData block above (from get_mock_leaderboard)
    }

    // Robust Title Resolution
    let resolvedTitle = testData.subject || 'Test';
    const isMock = testData.test_type === 'mock' || testData.is_mock;
    const examName = examConfig?.name || testData.exam_type?.toUpperCase() || 'Exam';

    if (isMock && testData.session_id) {
      // Fetch session title if not already present
      const { data: session, error: sErr } = await (supabase as any)
        .from('mock_sessions')
        .select('is_active, title, start_time, end_time')
        .eq('id', testData.session_id)
        .maybeSingle();
      
      if (sErr) console.warn('Session check error:', sErr);
      if (session) {
        const now = new Date();
        const start = session.start_time ? new Date(session.start_time) : null;
        const end = session.end_time ? new Date(session.end_time) : null;
        const isCurrentlyLive = start && end && now >= start && now <= end;
        
        // Strictly use time window if available, otherwise fallback to is_active BUT ensure not past end time
        const isPast = end && now > end;
        if (!isPast && (isCurrentlyLive || session.is_active)) setIsSessionLive(true);
        if (session.title) {
          // If subject is "All Subjects" or matches the exam name/title, just use session title
          const isGenericSubject = !testData.subject ||
                                  testData.subject === 'All Subjects' ||
                                  testData.subject === 'International Mock' ||
                                  testData.subject.toLowerCase() === examName.toLowerCase() ||
                                  session.title.toLowerCase().includes(testData.subject.toLowerCase());
          
          resolvedTitle = isGenericSubject ? session.title : `${session.title} - ${testData.subject}`;
        }
      }
    } else if (isMock) {
      // Fallback for practice mocks or mocks without session title
      resolvedTitle = (!testData.subject || testData.subject === 'All Subjects')
        ? `${examName} Mock Test` 
        : testData.subject;
    }

    setSessionTitle(resolvedTitle);

    // ── Security Fix: Check expert access BEFORE fetching questions ──
    // The plan decides; the database rule is asked too, because it doesn't know every plan by name.
    let canViewExpert = premiumRef.current;
    if (user) {
      const { data: expertData } = await (supabase as any).rpc('can_view_expert_explanations', { user_uuid: user.id });
      if (expertData && expertData.length > 0) {
        canViewExpert = canViewExpert || Boolean(expertData[0].allowed);
      }
    }
    setCanViewExplanations(canViewExpert); // Sync state for UI to use

    // Only fetch explanation if the user actually has access. 
    // This prevents free users from seeing explanations via React DevTools.
    // Note: We strictly match the Supabase table schema to avoid 400 Bad Request errors.
    const columns = canViewExpert 
      ? '*' 
      : 'answered_at, correct_index, created_at, diagram, difficulty, exam_type, id, image_description, is_corrected, is_marked, master_question_id, media, options, passage, practice_question_id, question_number, question_text, section_name, section_number, source_table, stage, subject, test_id, time_spent_seconds, topic, user_answer';

    // Fetch questions
    const { data: questionsData } = await (supabase as any)
      .from('questions').select(columns).eq('test_id', effectiveTestId).order('question_number');

    if (questionsData) {
      let finalQs = questionsData;
      const isMock = testData.test_type === 'mock' || testData.is_mock;

      if (isMock && testData.exam_type) {
        const cfg = allExams[testData.exam_type] || activeExam || Object.values(allExams)[0];
        if (cfg?.sections) {
          const isCents = testData.exam_type?.includes('cent-s');
          const hasReading = questionsData.some((q: any) => {
            const val = (q.section_name || q.subject || q.topic || '').toLowerCase();
            return val.includes('reading') || val.includes('comprehension');
          });
          const activeSections = (isCents && !hasReading && questionsData.length <= 55)
            ? cfg.sections.filter((s: any) => !s.name.toLowerCase().includes('reading') && !s.name.toLowerCase().includes('comprehension'))
            : cfg.sections;

          const sectionOrder = activeSections.map((s: any) => s.name.toLowerCase());
          const getName = (q: any) => {
            let name = (q.section_name || q.subject || q.topic || '').toLowerCase().trim();
            if (!name && activeSections) {
              const qNum = q.question_number || (questionsData.indexOf(q) + 1);
              let cum = 0;
              for (const sec of activeSections) {
                cum += sec.questionCount;
                if (qNum <= cum) { name = sec.name.toLowerCase(); break; }
              }
            }
            if (name.includes('reading') || name.includes('comprehension')) return 'reading and comprehension';
            if (name.includes('math')) return 'mathematics';
            if (name.includes('logic') || name.includes('reasoning') || name.includes('texts')) return 'reasoning on texts and data';
            if (name.includes('bio')) return 'biology';
            if (name.includes('chem')) return 'chemistry';
            if (name.includes('phys')) return 'physics';
            return name;
          };
          
          // Strict enforcement for cent-s-prep distribution
          if (testData.exam_type === 'cent-s-prep') {
            const readingQs = questionsData.filter(q => getName(q) === 'reading and comprehension');
            const mathQs = questionsData.filter(q => getName(q) === 'mathematics');
            const reasoningQs = questionsData.filter(q => getName(q) === 'reasoning on texts and data');
            const bioQs = questionsData.filter(q => getName(q) === 'biology');
            const chemQs = questionsData.filter(q => getName(q) === 'chemistry');
            const physQs = questionsData.filter(q => getName(q) === 'physics');
            
            if (readingQs.length > 0 || questionsData.length > 55) {
              // 6-section new CEnT-S (10, 15, 15, 10, 10, 5)
              finalQs = [
                ...readingQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 10),
                ...mathQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 15),
                ...reasoningQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 15),
                ...bioQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 10),
                ...chemQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 10),
                ...physQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 5)
              ];
            } else {
              // Legacy 5-section CEnT-S (15, 15, 10, 10, 5)
              finalQs = [
                ...mathQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 15),
                ...reasoningQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 15),
                ...bioQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 10),
                ...chemQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 10),
                ...physQs.sort((a,b) => (a.question_number || 0) - (b.question_number || 0)).slice(0, 5)
              ];
            }

            // If some questions weren't matched by getName, add them at the end
            const usedIds = new Set(finalQs.map(q => q.id));
            const remaining = questionsData.filter(q => !usedIds.has(q.id));
            finalQs = [...finalQs, ...remaining];
          }
        }
      }

      const mapped = finalQs.map((q: any, idx: number) => ({
        ...q, question_number: idx + 1, options: q.options as string[], diagram: q.diagram as DiagramData | null,
      }));
      setQuestions(mapped);

      // Fallback media fetch - ensure IDs are valid to prevent 400 errors
      const missing = mapped
        .filter((q: any) => (!q.passage || !q.media) && (q.master_question_id || q.practice_question_id || q.session_question_id))
        .map((q: any) => q.master_question_id || q.practice_question_id || q.session_question_id)
        .filter(Boolean);

      if (missing.length > 0) {
        // Chunk fetches to avoid URL length limits (400 errors)
        const batchSize = 30;
        let allExtra: any[] = [];
        for (let i = 0; i < missing.length; i += batchSize) {
          const batch = missing.slice(i, i + batchSize);
          const [pr, sr, lr] = await Promise.all([
            (supabase as any).from('practice_questions').select('id, passage, media, diagram').in('id', batch),
            (supabase as any).from('session_questions').select('id, passage, media, diagram').in('id', batch),
            (supabase as any).from('learning_quiz_questions').select('id').in('id', batch),
          ]);
          [pr, sr, lr].forEach(r => r.data?.forEach((m: any) => { if (m.passage || m.media || m.diagram) allExtra.push(m); }));
        }

        if (allExtra.length > 0) {
          const mm = new Map<string, any>();
          allExtra.forEach(m => mm.set(m.id, m));
          setQuestions(prev => prev.map(q => {
            const mid = q.master_question_id || q.practice_question_id || q.session_question_id;
            const master = mid ? mm.get(mid) : null;
            return master ? { ...q, passage: q.passage || master.passage, media: q.media || master.media, diagram: q.diagram || master.diagram } : q;
          }));
        }
      }

      // Compute raw score
      if (examConfig) {
        let raw = 0;
        mapped.forEach((q: any) => {
          raw += markOf(testData.exam_type, examConfig.scoring, q);
        });
        setRawScore(Number(raw.toFixed(isBocconi(testData.exam_type) ? 2 : 1)));
      }

      // Fetch reports
      if (user) {
        const mids = mapped.map((q: any) => q.master_question_id || q.id).filter(Boolean);
        if (mids.length > 0) {
          const { data: reps } = await (supabase as any).from('question_reports').select('master_question_id').eq('user_id', user.id).in('master_question_id', mids);
          if (reps) {
            const repSet = new Set(reps.map((r: any) => r.master_question_id));
            setQuestions(prev => prev.map(q => ({ ...q, is_reported: repSet.has(q.master_question_id || q.id) })));
          }
        }
      }

      if (testData.score >= 60 && testData.proctoring_status !== 'disqualified') checkReviewEligibility();
      
      // Fetch bookmarks
      if (user) {
        const { data: bks } = await (supabase as any).from('bookmarked_questions').select('question_id').eq('user_id', user.id);
        if (bks) setBookmarkedIds(new Set(bks.map((b: any) => b.question_id)));
      }
    }
    setLoading(false);
  };

  const handleBookmark = async (question: Question) => {
    if (!user) return;
    const isBookmarked = bookmarkedIds.has(question.id);
    try {
      if (isBookmarked) {
        await (supabase as any).from('bookmarked_questions').delete().eq('user_id', user.id).eq('question_id', question.id);
        setBookmarkedIds(prev => {
          const next = new Set(prev);
          next.delete(question.id);
          return next;
        });
        toast({ title: 'Bookmark Removed' });
      } else {
        await (supabase as any).from('bookmarked_questions').insert({
          user_id: user.id,
          question_id: question.id,
          master_question_id: question.master_question_id || question.id,
          source_table: question.source_table || (test?.test_type === 'practice' ? 'practice_questions' : 'session_questions'),
          exam_type: test?.exam_type || 'standard'
        });
        setBookmarkedIds(prev => {
          const next = new Set(prev);
          next.add(question.id);
          return next;
        });
        toast({ title: 'Question Bookmarked' });
      }
    } catch {
      toast({ title: 'Operation Failed', variant: 'destructive' });
    }
  };

  const handleReport = async (question: Question, reason: string, details?: string) => {
    if (!user) return;
    try {
      const { error } = await (supabase as any).from('question_reports').insert({
        user_id: user.id, question_id: question.id,
        master_question_id: question.master_question_id || question.id,
        reason, details, source_table: question.source_table || 'practice_questions',
      });
      if (error) throw error;
      
      // Auto bookmark on report (only if not already bookmarked)
      if (!bookmarkedIds.has(question.id)) {
        await handleBookmark(question);
      }

      toast({ title: 'Report Submitted', description: 'Question bookmarked for tracking.' });
      setQuestions(prev => prev.map(q => q.id === question.id ? { ...q, is_reported: true } : q));
    } catch {
      toast({ title: 'Report Failed', variant: 'destructive' });
    }
  };

  if (loading && APP_UI) return <Preparing title="Opening your result" />;
  if (loading && isDesk()) return <Opening>Opening your result</Opening>;
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }
  if (!test && APP_UI) return <Message icon="file" title="We can’t find this result" foot={<Cta><AppBtn onClick={() => navigate('/mobile/history')}>See my history</AppBtn></Cta>} />;
  if (!test && isDesk()) return <Notice title="We can’t find this result" actions={<Btn lg onClick={() => navigate('/history')}>See my history</Btn>}>It may belong to another account, or the link is not complete.</Notice>;
  if (!test) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-slate-500">Result not found.</p>
      </div>
    );
  }

  const isMock = test.test_type === 'mock' || test.is_mock;
  const isPractice = !isMock;
  const totalQs = test.total_questions || questions.length;
  const attempted = test.correct_answers + test.wrong_answers;
  const accuracy = attempted > 0 ? Math.round((test.correct_answers / attempted) * 100) : 0;
  const completedPct = totalQs > 0 ? ((attempted / totalQs) * 100).toFixed(2) : '0.00';
  const marksObtained = rawScore !== null ? rawScore : test.score;
  const marksLost = !testConfig ? 0 : isBocconi(test.exam_type) && questions.length ? Number(questions.reduce((s, q) => s + (q.user_answer !== null && q.user_answer !== q.correct_index ? Math.abs(markOf(test.exam_type, testConfig.scoring, q)) : 0), 0).toFixed(2)) : Number((test.wrong_answers * Math.abs(testConfig.scoring.incorrect)).toFixed(1));
  const marksSkipped = test.skipped_answers;
  const maxMarks = testConfig ? Number((totalQs * testConfig.scoring.correct).toFixed(0)) : totalQs;
  const topperEntry = rankings?.leaderboard?.[0];

  const handleDownloadReport = async () => {
    const topics = new Map<string, { name: string; right: number; total: number }>();
    questions.forEach(q => {
      const name = q.topic || q.section_name || q.subject || 'General', t = topics.get(name) || { name, right: 0, total: 0 };
      topics.set(name, { name, right: t.right + (q.user_answer === q.correct_index ? 1 : 0), total: t.total + 1 });
    });
    try {
      await generateResultReportPDF({
        test, sessionTitle, user, rankings, avgData, sectionPerf, testConfig, accuracy, maxMarks,
        name: profile?.display_name || user?.user_metadata?.display_name || 'Student',
        exam: examShort(testConfig?.name),
        marksObtained: marksObtained as number, topics: [...topics.values()],
        marks: questions.map(q => q.user_answer === null ? 'skip' : q.user_answer === q.correct_index ? 'right' : 'wrong'),
      });
    } catch (error) {
      console.error('Result PDF:', error);
      toast({ title: 'The PDF didn’t work', description: 'Check your connection and try again.', variant: 'destructive' });
    }
  };

  // ── Section-wise performance ──────────────────────────────────────────────────
  // Strategy:
  //   1. Group questions by section_name/subject/topic using keyword matching
  //   2. For any unmapped questions, assign to the section whose mapped questions
  //      are NEAREST by question_number (prevents questions "disappearing")
  //   3. Last resort: positional fallback if NO questions could be mapped at all
  const sectionPerf = (() => {
    if (!testConfig?.sections || questions.length === 0) return [];

    // Helper: map a raw string to a canonical section name via keyword matching.
    // RULE: Only use UNAMBIGUOUS keywords — terms that appear in multiple sections
    //       (energy, thermo, nuclear, electron, mass, pressure, heat, current) are
    //       deliberately omitted. Ambiguous questions fall to nearest-neighbor below.
    const resolveToSection = (raw: string): string | null => {
      const lower = (raw || '').toLowerCase().trim();
      if (!lower) return null;

      // 1. Exact match (fastest path for correctly-stored section_names)
      const exact = testConfig.sections.find((s: any) => s.name.toLowerCase() === lower);
      if (exact) return exact.name;

      // 2. Prefix/suffix: handles "Physics & Math" ↔ "Physics and Mathematics" variants
      for (const sec of testConfig.sections) {
        const sn = sec.name.toLowerCase();
        if (sn.startsWith(lower) || lower.startsWith(sn)) return sec.name;
      }

      // 3. Unambiguous subject-level keyword — score each section independently
      //    and return the one with the highest score. Ties → unmapped → nearest-neighbor.
      const scores: Record<string, number> = {};
      testConfig.sections.forEach((s: any) => { scores[s.name] = 0; });

      for (const sec of testConfig.sections) {
        const sn = sec.name.toLowerCase();

        // ── BIOLOGY (unambiguous biology-only topics) ─────────────────────────
        if (sn.includes('bio')) {
          if (/\bbio(logy)?\b/.test(lower)) scores[sec.name] += 100;
          const bioTopics = /\b(cell\b|organelle|tissue|plant\b|algae|fungi|bacteri|virus\b|animal\b|mammal|physiology|anatomy|genetics\b|dna\b|rna\b|protein\b|enzyme\b|atp\b|respiration|photosynthesis|evolution\b|ecology\b|ecosystem|taxonomy|heredity|mendelian|chromosome|mutation\b|mitosis|meiosis|neuron\b|nerve\b|muscle\b|blood\b|heart\b|lung\b|kidney\b|digestion|hormone\b|immune|reproduction|embryo|biodiversity|biotechnology|cloning\b|species\b|organism|population\b|osmosis|diffusion\b|prokaryot|eukaryot|cell membrane|cell wall|ribosome|mitochondria|chloroplast)\b/;
          if (bioTopics.test(lower)) scores[sec.name] += 60;
        }

        // ── CHEMISTRY (unambiguous chemistry-only topics) ─────────────────────
        // NOTE: 'thermo','nuclear','electron','energy','mass','pressure','heat',
        //       'current','radiation','carbon','nitrogen','oxygen' are EXCLUDED
        //       because they're ambiguous with Physics topics.
        if (sn.includes('chem')) {
          if (/\bchem(istry)?\b/.test(lower)) scores[sec.name] += 100;
          const chemTopics = /\b(stoichiometry|stoich|ionic\b|covalent|redox\b|oxidation|oxidat|acid\b|acids\b|alkalin|ph\b|buffer\b|equilibrium|equilibr|molarit|molarity|precipit|enthalpy|enthalp|entropy|enthropy|gibbs\b|catalyst|isomer|nomenclature|nomencl|hydrocarbon|alkane|alkene|alkyne|alcohol\b|ester\b|amine\b|amide\b|carbonyl|polymer\b|solubility|solubil|periodic table|valence\b|halide|titrat|electrochemistry|electrolyte|galvanic|electrolysis|oxidation state|oxidation number|chemical bond|chemical reaction|chemical equilibrium|reaction rate|le chatelier|hess|avogadro|molec|mole\b|mol\b|limiting reagent|yield\b|empirical formula|molecular formula)\b/;
          if (chemTopics.test(lower)) scores[sec.name] += 60;
        }

        // ── PHYSICS & MATHEMATICS (unambiguous physics/math-only topics) ──────
        // NOTE: 'energy','thermo','heat','temperature','pressure','nuclear',
        //       'radiation','mass','electron','current','fluid','electr' are
        //       EXCLUDED — use specific physics terms only.
        if (sn.includes('phys') || sn.includes('math')) {
          if (/\b(physic|physics|math|mathemat)\b/.test(lower)) scores[sec.name] += 100;
          const physTopics = /\b(kinematics|kinema|dynamics\b|dynamic\b|newton|torque|momentum\b|wave\b|waves\b|sound\b|optics\b|optic\b|lens\b|mirror\b|magnetism|magnetic field|electric circuit|circuit\b|voltage\b|resistance\b|capacitance|capacit|gravitation|gravitational|satellite|orbit\b|quantum\b|algebra\b|arithmetic|arithmet|polynomial|logarithm|trigonometry|trigon|sine\b|cosine\b|tangent\b|geometry\b|geometric|vector\b|vectors\b|matrix\b|matrices|determinant|probability\b|statistics\b|combination\b|permutation\b|sequence\b|series\b|calculus\b|derivative\b|integral\b|differentiation|integration|electrostatic|electromagnetism|electromagnetic|magnetic force|lorentz|faraday|coulomb|ohm\b|ampere\b|snell|doppler|hooke|projectile|inclined plane|centripetal|angular velocity|angular momentum)\b/;
          if (physTopics.test(lower)) scores[sec.name] += 60;
        }

        // ── READING & COMPREHENSION ──────────────────────────────────────────
        if (sn.includes('reading') || sn.includes('comprehension')) {
          if (/\b(reading|comprehension|passage|text analysis|core meaning|text structure)\b/.test(lower)) scores[sec.name] += 100;
        }

        // ── LOGICAL REASONING & GENERAL KNOWLEDGE ─────────────────────────────
        if (sn.includes('logic') || sn.includes('reason') || sn.includes('general') || sn.includes('knowledge')) {
          if (/\b(logic|logical|reasoning|reason\b|argument|syllogism|deduction|induction|inference|assumption|conclusion|critical thinking|analogy|general knowledge|gk\b|history\b|geography\b|culture\b|philosophy|politics|european union|eu\b|civics)\b/.test(lower)) scores[sec.name] += 80;
        }
      }

      // Return the section with the highest score (must be > 0)
      let bestSection: string | null = null;
      let bestScore = 0;
      for (const [secName, score] of Object.entries(scores)) {
        if (score > bestScore) { bestScore = score; bestSection = secName; }
      }
      if (bestSection) return bestSection;

      // 4. Last keyword pass: any 4+ char word from the section name in raw
      for (const sec of testConfig.sections) {
        const words = sec.name.toLowerCase().split(/[\s&,\/]+/);
        if (words.some((w: string) => w.length >= 4 && lower.includes(w))) return sec.name;
      }

      return null; // → goes to nearest-neighbor fallback
    };

    // Build buckets
    const buckets: Record<string, Question[]> = {};
    testConfig.sections.forEach((sec: any) => { buckets[sec.name] = []; });

    const unmapped: Question[] = [];
    questions.forEach(q => {
      const raw = q.section_name || q.subject || q.topic || '';
      const resolved = resolveToSection(raw);
      if (resolved && buckets[resolved] !== undefined) {
        buckets[resolved].push(q);
      } else {
        unmapped.push(q);
      }
    });

    // ── Nearest-neighbor fallback for unmapped questions ──────────────────────
    // Questions are ordered by question_number. Since StartTest groups by section
    // then by order_index, adjacent question numbers belong to the same section.
    // So assign each unmapped question to the section of its nearest mapped neighbor.
    if (unmapped.length > 0) {
      const totalMapped = Object.values(buckets).reduce((sum, arr) => sum + arr.length, 0);

      if (totalMapped > 0) {
        // Build a sorted array of { qNum, sectionName } for mapped questions
        const mappedIndex: Array<{ qNum: number; section: string }> = [];
        Object.entries(buckets).forEach(([secName, qs]) => {
          qs.forEach(q => {
            if (q.question_number != null) {
              mappedIndex.push({ qNum: q.question_number, section: secName });
            }
          });
        });
        mappedIndex.sort((a, b) => a.qNum - b.qNum);

        unmapped.forEach(q => {
          if (mappedIndex.length === 0) return;
          const qNum = q.question_number ?? 0;

          // Binary-search-style: find closest question_number in mappedIndex
          let best = mappedIndex[0];
          let lo = 0; let hi = mappedIndex.length - 1;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (Math.abs(mappedIndex[mid].qNum - qNum) < Math.abs(best.qNum - qNum)) best = mappedIndex[mid];
            if (mappedIndex[mid].qNum < qNum) lo = mid + 1;
            else hi = mid - 1;
          }
          buckets[best.section].push(q);
        });
      } else {
        // Truly no matches — full positional fallback
        let start = 0;
        return testConfig.sections.map((sec: any) => {
          const sqs = questions.slice(start, start + sec.questionCount);
          start += sec.questionCount;
          const correct = sqs.filter(q => q.user_answer === q.correct_index).length;
          const incorrect = sqs.filter(q => q.user_answer !== null && q.user_answer !== q.correct_index).length;
          const skipped = sqs.filter(q => q.user_answer === null).length;
          const acc = sqs.length > 0 ? Math.round((correct / sqs.length) * 100) : 0;
          const totalTime = sqs.reduce((s, q) => s + (q.time_spent_seconds || 0), 0);
          const rawSec = !testConfig ? correct : isBocconi(test.exam_type) ? Number(sqs.reduce((s, q) => s + markOf(test.exam_type, testConfig.scoring, q), 0).toFixed(2)) : Number((correct * testConfig.scoring.correct + incorrect * testConfig.scoring.incorrect).toFixed(1));
          return { name: sec.name, score: rawSec, correct, incorrect, skipped, accuracy: acc, timeSecs: totalTime, questionCount: sqs.length };
        });
      }
    }

    // Final stats per section
    return testConfig.sections.map((sec: any) => {
      const sqs = buckets[sec.name] || [];
      const correct = sqs.filter(q => q.user_answer === q.correct_index).length;
      const incorrect = sqs.filter(q => q.user_answer !== null && q.user_answer !== q.correct_index).length;
      const skipped = sqs.filter(q => q.user_answer === null).length;
      const acc = sqs.length > 0 ? Math.round((correct / sqs.length) * 100) : 0;
      const totalTime = sqs.reduce((s, q) => s + (q.time_spent_seconds || 0), 0);
      const rawSec = !testConfig ? correct : isBocconi(test.exam_type) ? Number(sqs.reduce((s, q) => s + markOf(test.exam_type, testConfig.scoring, q), 0).toFixed(2)) : Number((correct * testConfig.scoring.correct + incorrect * testConfig.scoring.incorrect).toFixed(1));
      return { name: sec.name, score: rawSec, correct, incorrect, skipped, accuracy: acc, timeSecs: totalTime, questionCount: sqs.length };
    });
  })();



  const upgradeModal = (
    <UpgradeModal
      isOpen={isUpgradeModalOpen}
      onClose={() => setIsUpgradeModalOpen(false)}
      title="Unlock Expert Explanations"
      description="Upgrade to PRO to access detailed, step-by-step logic explanations for every question."
      feature="Deep Logic Explanations"
    />
  );
  const reviewModal = (
    <TrustpilotReviewModal
      isOpen={showReviewModal}
      onClose={() => { setShowReviewModal(false); localStorage.setItem('trustpilot_last_prompt', Date.now().toString()); }}
      onSuccess={() => setShowReviewModal(false)}
    />
  );

  if (!APP_UI && isDesk() && !hideLayout) {
    const pointsOf = (right: number, wrong: number, fallback: number) => isBocconi(test.exam_type) && right === test.correct_answers && wrong === test.wrong_answers ? marksObtained as number : testConfig ? Number((right * testConfig.scoring.correct + wrong * testConfig.scoring.incorrect).toFixed(1)) : fallback;
    const byTopic = new Map<string, { right: number; total: number }>();
    questions.forEach(q => {
      const name = q.topic || q.section_name || q.subject || 'General';
      const t = byTopic.get(name) || { right: 0, total: 0 };
      byTopic.set(name, { right: t.right + (q.user_answer === q.correct_index ? 1 : 0), total: t.total + 1 });
    });
    const shortDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    const myRankShown = rankings?.leaderboard?.some((e: any) => e.user_id === user?.id);
    const View = isMock ? MockResult : PracticeResult;
    const page = (
      <View
        title={sessionTitle || test.subject || 'Result'}
        mode={isMock ? (isSessionLive ? 'Live mock' : test.is_ranked ? 'Taken live' : 'Practice mock') : 'Taken'} date={test.completed_at ? shortDate(test.completed_at) : undefined}
        score={marksObtained as number} max={maxMarks} isMock={Boolean(isMock)} note={isMock ? lowestNote(test.exam_type, totalQs) : undefined}
        totals={{ right: test.correct_answers, wrong: test.wrong_answers, skipped: test.skipped_answers, total: totalQs, accuracy, lost: marksLost, seconds: test.time_taken_seconds }}
        marks={questions.map(q => q.user_answer === null ? 'skip' : q.user_answer === q.correct_index ? 'right' : 'wrong')}
        rank={rankings?.user_rank} people={rankings?.total_participants}
        percentile={rankings?.user_rank && rankings.total_participants ? (((rankings.total_participants - rankings.user_rank + 1) / rankings.total_participants) * 100).toFixed(1) : null}
        attempts={userAttempts.map((a, i) => ({ id: a.id, label: `${userAttempts.length - i}, ${a.is_ranked ? 'live' : 'practice'}, ${shortDate(a.completed_at)}` }))}
        attempt={effectiveTestId!} onAttempt={(id) => navigate(`/results/${id}`)}
        sections={sectionPerf} topics={[...byTopic].map(([name, t]) => ({ name, ...t }))} showDetail={hasPremiumAccess}
        onUpgrade={openPricingModal} onDetail={() => navigate(`/detailed-analysis/${effectiveTestId}`)}
        per={{ right: testConfig?.scoring.correct ?? 1, wrong: testConfig?.scoring.incorrect ?? 0 }}
        points={isBocconi(test.exam_type) && testConfig ? questions.map(q => markOf(test.exam_type, testConfig.scoring, q)) : undefined}
        best={topperEntry ? { score: pointsOf(topperEntry.correct_answers || 0, topperEntry.wrong_answers || 0, topperEntry.score), correct: topperEntry.correct_answers || 0, wrong: topperEntry.wrong_answers || 0, skipped: topperEntry.skipped_answers || 0 } : null}
        average={avgData ? { score: pointsOf(avgData.correct, avgData.incorrect, avgData.score), correct: avgData.correct, wrong: avgData.incorrect, skipped: avgData.skipped } : null}
        board={(rankings?.leaderboard || []).map((e: any) => ({ id: e.user_id, name: e.display_name || 'Student', score: pointsOf(e.correct_answers || 0, e.wrong_answers || 0, e.score), right: e.correct_answers || 0, rank: e.rank, me: e.user_id === user?.id }))}
        me={!myRankShown && rankings?.user_rank ? { rank: rankings.user_rank } : null}
        tab={activeTab} setTab={setActiveTab}
        onDownload={handleDownloadReport} onSolutions={() => setShowSolutions(true)} onBack={() => navigate(isMock ? '/mock-exams' : '/practice')}
        onAgain={isPractice ? () => navigate(`/start-test?subject=${encodeURIComponent(test.subject)}&count=${test.total_questions}`) : undefined}
        videos={<ResultShowcase placement={isMock ? 'mock_result' : 'practice_result'} examName={test.exam_type || ''} userId={user?.id} subject={isPractice ? (test.subject || undefined) : undefined} topic={isPractice ? (test.topic || undefined) : undefined} />}
      >
        {upgradeModal}
        {reviewModal}
      </View>
    );
    return (
      <>
        {isMock ? <Layout>{page}</Layout> : page}
        {showSolutions && (
          <SolutionsViewer
            questions={questions} bookmarkedIds={bookmarkedIds} canViewExplanations={canViewExplanations} isPremium={hasPremiumAccess} startAt={Number(new URLSearchParams(window.location.search).get('q')) || undefined}
            onClose={() => setShowSolutions(false)} onBookmark={handleBookmark} onReport={handleReport} onUpgrade={() => setIsUpgradeModalOpen(true)}
          />
        )}
      </>
    );
  }

  if (APP_UI) {
    if (showSolutions) {
      return (
        <SolutionsViewer
          questions={questions} bookmarkedIds={bookmarkedIds} canViewExplanations={canViewExplanations} isPremium={hasPremiumAccess}
          onClose={() => setShowSolutions(false)} onBookmark={handleBookmark} onReport={handleReport} onUpgrade={openPricingModal}
        />
      );
    }
    const pointsOf = (right: number, wrong: number, fallback: number) => isBocconi(test.exam_type) && right === test.correct_answers && wrong === test.wrong_answers ? marksObtained as number : testConfig ? Number((right * testConfig.scoring.correct + wrong * testConfig.scoring.incorrect).toFixed(1)) : fallback;
    const byTopic = new Map<string, { right: number; total: number }>();
    questions.forEach(q => {
      const name = q.topic || q.section_name || q.subject || 'General';
      const t = byTopic.get(name) || { right: 0, total: 0 };
      byTopic.set(name, { right: t.right + (q.user_answer === q.correct_index ? 1 : 0), total: t.total + 1 });
    });
    const shortDate = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
    const myRankShown = rankings?.leaderboard?.some((e: any) => e.user_id === user?.id);
    return (
      <ResultScreen
        title={sessionTitle || test.subject || 'Result'}
        mode={isMock ? (isSessionLive ? 'Live mock' : test.is_ranked ? 'Taken live' : 'Practice mock') : 'Taken'} date={test.completed_at ? shortDate(test.completed_at) : undefined}
        score={marksObtained as number} max={maxMarks} isMock={Boolean(isMock)} note={isMock ? lowestNote(test.exam_type, totalQs) : undefined}
        totals={{ right: test.correct_answers, wrong: test.wrong_answers, skipped: test.skipped_answers, total: totalQs, accuracy, lost: marksLost, seconds: test.time_taken_seconds }}
        marks={questions.map(q => q.user_answer === null ? 'skip' : q.user_answer === q.correct_index ? 'right' : 'wrong')}
        rank={rankings?.user_rank} people={rankings?.total_participants}
        percentile={rankings?.user_rank && rankings.total_participants ? (((rankings.total_participants - rankings.user_rank + 1) / rankings.total_participants) * 100).toFixed(1) : null}
        attempts={userAttempts.map((a, i) => ({ id: a.id, label: `${userAttempts.length - i}, ${a.is_ranked ? 'live' : 'practice'}, ${shortDate(a.completed_at)}` }))}
        attempt={effectiveTestId!} onAttempt={(id) => navigate(`/results/${id}`)}
        sections={sectionPerf} topics={[...byTopic].map(([name, t]) => ({ name, ...t }))} showDetail={hasPremiumAccess}
        onUpgrade={openPricingModal} onDetail={() => navigate(`/mobile/detailed-analysis/${effectiveTestId}`)}
        you="You"
        best={topperEntry ? { score: pointsOf(topperEntry.correct_answers || 0, topperEntry.wrong_answers || 0, topperEntry.score), correct: topperEntry.correct_answers || 0, wrong: topperEntry.wrong_answers || 0, skipped: topperEntry.skipped_answers || 0 } : null}
        average={avgData ? { score: pointsOf(avgData.correct, avgData.incorrect, avgData.score), correct: avgData.correct, wrong: avgData.incorrect, skipped: avgData.skipped } : null}
        board={(rankings?.leaderboard || []).map((e: any) => ({ id: e.user_id, name: e.display_name || 'Student', score: pointsOf(e.correct_answers || 0, e.wrong_answers || 0, e.score), right: e.correct_answers || 0, rank: e.rank, me: e.user_id === user?.id }))}
        me={!myRankShown && rankings?.user_rank ? { name: 'You', rank: rankings.user_rank } : null}
        tab={activeTab} setTab={setActiveTab}
        onDownload={handleDownloadReport} onSolutions={() => setShowSolutions(true)} onBack={() => navigate('/mobile/dashboard')}
        onAgain={isPractice ? () => navigate(`/mobile/start-test?subject=${encodeURIComponent(test.subject)}&count=${test.total_questions}`) : undefined}
        videos={<ResultShowcase placement={isMock ? 'mock_result' : 'practice_result'} examName={test.exam_type || ''} userId={user?.id} subject={isPractice ? (test.subject || undefined) : undefined} topic={isPractice ? (test.topic || undefined) : undefined} />}
      >
        {upgradeModal}
        {reviewModal}
      </ResultScreen>
    );
  }

  return (
    <>
      {showSolutions && (
        <SolutionsViewer
          questions={questions}
          bookmarkedIds={bookmarkedIds}
          canViewExplanations={canViewExplanations}
          isPremium={hasPremiumAccess}
          onClose={() => setShowSolutions(false)}
          onBookmark={handleBookmark}
          onReport={handleReport}
          onUpgrade={() => setIsUpgradeModalOpen(true)}
        />
      )}
      {hideLayout ? (
        <div className="min-h-screen bg-background overflow-x-hidden">
          {/* Main content directly */}
          <div className="max-w-6xl mx-auto px-1 sm:px-4 py-1 sm:py-8 overflow-x-hidden">
            <ResultsContent />
          </div>
        </div>
      ) : (
        <Layout>
          <div className="min-h-screen bg-background pb-12 overflow-x-hidden">
            <div className="max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-8">
              <ResultsContent />
            </div>
          </div>
        </Layout>
      )}
    </>
  );

  function ResultsContent() {
    return (
      <>

          {/* ── Header Card ─────────────────────────────────────────── */}
          <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm p-3 sm:p-5 mb-4 relative overflow-hidden">
            <div className="absolute right-0 top-0 w-48 h-full opacity-10 pointer-events-none">
              <svg viewBox="0 0 200 120" className="w-full h-full" fill="none">
                <circle cx="160" cy="20" r="80" fill="#6366f1" />
              </svg>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 relative z-10">
              <div>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <button onClick={() => navigate(window.innerWidth <= 1024 ? '/mobile/dashboard' : '/dashboard')} className="flex items-center gap-1.5 p-1.5 pr-3 rounded-lg hover:bg-slate-100 transition-colors text-slate-500 hover:text-slate-700">
                    <ArrowLeft className="w-4 h-4" />
                    <span className="text-xs font-bold uppercase tracking-widest hidden sm:inline-block">Dashboard</span>
                  </button>
                  <h1 className="text-base sm:text-xl font-black text-slate-900 dark:text-white">
                    {sessionTitle || test.subject || test.exam_type?.toUpperCase() || 'Test'}
                    {rankings && (
                      <span className={cn(
                        "ml-2 text-xs font-bold px-2 py-0.5 rounded-full border",
                        isSessionLive 
                          ? "text-rose-600 bg-rose-50 border-rose-100 animate-pulse" 
                          : test.is_ranked 
                            ? "text-indigo-600 bg-indigo-50 border-indigo-100 dark:bg-indigo-900/20 dark:border-indigo-900/50"
                            : "text-slate-500 bg-slate-50 border-slate-200 dark:bg-slate-800 dark:border-slate-700"
                      )}>
                        {isSessionLive 
                          ? '🔴 Live Mock Test' 
                          : test.is_ranked 
                            ? 'Took in Live' 
                            : 'Practice Mock Test'}
                      </span>
                    )}
                  </h1>
                </div>
                
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] sm:text-xs text-slate-500 font-medium sm:ml-8 mt-1.5 sm:mt-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-orange-500">⊙</span> {totalQs} Qs • {maxMarks} Marks
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> {testConfig?.durationMinutes || test.time_limit_minutes || Math.round((test.time_taken_seconds || 0) / 60)}m
                  </span>
                  {isMock && lowestNote(test.exam_type, totalQs) && <span className="w-full">{lowestNote(test.exam_type, totalQs)}</span>}
                  {test.completed_at && (
                    <span className="flex items-center gap-1.5">
                      <span>📅</span> {new Date(test.completed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                <select 
                  className="text-xs font-semibold border border-slate-200 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  value={effectiveTestId}
                  onChange={(e) => navigate(`/results/${e.target.value}`)}
                >
                  {userAttempts.map((att, i) => {
                    const bestAttempt = [...userAttempts].sort((a, b) => (b.correct_answers || 0) - (a.correct_answers || 0))[0];
                    const isBest = att.id === bestAttempt?.id;
                    const mode = att.is_ranked ? '[Live]' : '[Practice]';
                    return (
                      <option key={att.id} value={att.id}>
                        {isBest ? '⭐ ' : ''}Attempt {userAttempts.length - i} {mode} ({new Date(att.completed_at).toLocaleDateString()})
                      </option>
                    );
                  })}
                  {userAttempts.length === 0 && <option value={testId}>Attempt 1</option>}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-3 mt-4 sm:mt-5 sm:ml-8 border-t border-slate-50 pt-3 sm:pt-0 sm:border-0 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
               <Button
                variant="outline"
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white border-none font-black text-[10px] sm:text-xs gap-2 px-3 sm:px-4 shadow-sm shrink-0"
                onClick={handleDownloadReport}
              >
                <span>📥</span> Download
              </Button>

              <Button
                size="sm"
                onClick={() => setShowSolutions(true)}
                className="text-[10px] sm:text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-sm shrink-0"
              >
                View Solutions
              </Button>
            </div>
          </div>

          {/* ── Tabs ────────────────────────────────────────────────── */}
          <div className="flex gap-1 bg-white dark:bg-card border border-slate-200 dark:border-border rounded-2xl p-1 mb-4 w-fit shadow-sm overflow-x-auto max-w-full">
            {['summary', ...(isMock ? ['leaderboard'] : [])].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={cn(
                  'px-5 py-2 rounded-xl text-sm font-bold transition-all capitalize',
                  activeTab === tab
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-200 dark:border-border'
                    : 'text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300'
                )}
              >
                {tab === 'summary' ? 'Result Summary' : 'Leaderboard'}
              </button>
            ))}
          </div>

          {/* ═══════════════════════════════════════════════════════════
              RESULT SUMMARY TAB
          ══════════════════════════════════════════════════════════════ */}
          {activeTab === 'summary' && (
            <div className="space-y-4">

              {/* ── Score + Rank Row ──────────────────────────────────── */}
              <div className={cn('grid gap-4', isMock ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-sm')}>
                {/* Score card */}
                <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm p-5">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">SCORE</p>
                  <p className="text-4xl font-black text-slate-900 dark:text-white leading-none">
                    {marksObtained}
                    <span className="text-base font-bold text-slate-400">/{maxMarks}</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-1 font-medium">
                    Percentile: <span className="font-bold text-slate-700 dark:text-slate-300">
                      {rankings?.user_rank && rankings.total_participants
                        ? (((rankings.total_participants - rankings.user_rank + 1) / rankings.total_participants) * 100).toFixed(1)
                        : '—'}
                    </span>
                  </p>
                </div>

                {/* Rank card - only for mock */}
                {isMock && (
                  <div className="bg-emerald-50 dark:bg-emerald-900/10 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 shadow-sm p-5 relative overflow-hidden">
                    <div className="absolute right-3 bottom-2 opacity-20 text-5xl">🏆</div>
                    <p className="text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mb-1">RANK <span className="lowercase font-bold opacity-80">(best attempt)</span></p>
                    <p className="text-4xl font-black text-emerald-700 dark:text-emerald-300 leading-none">
                      {rankings?.user_rank ?? '—'}
                    </p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                      {rankings ? `of ${rankings.total_participants} students` : 'Applying ranking updates...'}
                    </p>
                  </div>
                )}
              </div>

              {/* ── Premium Upgrade Nudge (Free users only) ──────────── */}
              {PURCHASES_ENABLED && !hasPremiumAccess && (
                <div className="relative overflow-hidden rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-purple-950/30 shadow-sm p-5">
                  {/* Background glow */}
                  <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-indigo-300/20 dark:bg-indigo-500/10 blur-2xl pointer-events-none" />
                  <div className="absolute -left-4 -bottom-4 w-24 h-24 rounded-full bg-purple-300/20 dark:bg-purple-500/10 blur-xl pointer-events-none" />
                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-md shadow-indigo-200 dark:shadow-indigo-900">
                        <Zap className="w-5 h-5 text-white fill-white" />
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-900 dark:text-white mb-0.5">
                          Premium students score <span className="text-indigo-600 dark:text-indigo-400">18+ points higher</span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          Unlock step-by-step explanations, advanced analytics & unlimited mocks to pinpoint exactly where you're losing marks.
                        </p>
                        <div className="flex items-center gap-3 mt-2">
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Detailed Explanations
                          </span>
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Advanced Analytics
                          </span>
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" /> Unlimited Mocks
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={openPricingModal}
                      className="shrink-0 flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-black text-xs px-5 py-3 rounded-xl shadow-md shadow-indigo-200 dark:shadow-indigo-900/50 transition-all whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Unlock Premium
                    </button>
                  </div>
                </div>
              )}

              {/* ── Video Showcase (course conversion) ─────────────────── */}
              <ResultShowcase
                placement={isMock ? 'mock_result' : 'practice_result'}
                examName={test.exam_type || ''}
                userId={user?.id}
                subject={isPractice ? (test.subject || undefined) : undefined}
                topic={isPractice ? (test.topic || undefined) : undefined}
              />

              {/* ── Your Progress ─────────────────────────────────────── */}
              <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm p-5">
                <h3 className="text-sm font-black text-slate-700 dark:text-slate-200 mb-4">Your Progress</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {/* Row 1 */}
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Correct</span>
                    </div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{test.correct_answers}/{totalQs}</p>
                    <div className="h-0.5 bg-emerald-500 mt-1.5 rounded-full" style={{ width: `${(test.correct_answers / totalQs) * 100}%` }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <XCircle className="w-3.5 h-3.5 text-red-500" />
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Incorrect</span>
                    </div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{test.wrong_answers}/{totalQs}</p>
                    <div className="h-0.5 bg-red-400 mt-1.5 rounded-full" style={{ width: `${(test.wrong_answers / totalQs) * 100}%` }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <MinusCircle className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Skipped</span>
                    </div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{test.skipped_answers}/{totalQs}</p>
                    <div className="h-0.5 bg-slate-300 mt-1.5 rounded-full" style={{ width: `${(test.skipped_answers / totalQs) * 100}%` }} />
                  </div>
                  {/* Row 2 */}
                  <div>
                    <p className="text-xs text-slate-400 font-medium mb-0.5">Marks Obtained</p>
                    <p className="text-sm font-black text-emerald-600">+{rawScore ?? marksObtained}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 font-medium mb-0.5">Marks Lost</p>
                    <p className="text-sm font-black text-red-500">-{marksLost}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 font-medium mb-0.5">Marks Skipped</p>
                    <p className="text-sm font-black text-slate-500">{marksSkipped}</p>
                  </div>
                  {/* Row 3 */}
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-indigo-500 text-xs">◎</span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Accuracy</span>
                    </div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{accuracy}%</p>
                    <div className="h-0.5 bg-indigo-400 mt-1.5 rounded-full" style={{ width: `${accuracy}%` }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-emerald-500 text-xs">✓</span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Completed</span>
                    </div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{completedPct}%</p>
                    <div className="h-0.5 bg-emerald-300 mt-1.5 rounded-full" style={{ width: `${completedPct}%` }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Time Taken</span>
                    </div>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{formatHMS(test.time_taken_seconds)}</p>
                  </div>
                </div>
              </div>

                            {/* ── Section Wise Performance ─────────────────── */}
              {sectionPerf.length > 0 && (
                <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm p-5 relative overflow-hidden">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-black text-slate-700 dark:text-slate-200">Section Wise Performance</h3>
                    {!hasPremiumAccess && (
                      <span className="flex items-center gap-1 text-[10px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-1 rounded-lg">
                        <Lock className="w-3 h-3" /> {PURCHASES_ENABLED ? 'Premium' : 'Not in your plan'}
                      </span>
                    )}
                  </div>
                  {/* Blurred overlay for free users */}
                  <div className={cn("overflow-x-auto", !hasPremiumAccess && "select-none pointer-events-none blur-[5px] opacity-60")}>
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="text-slate-400 font-black uppercase tracking-widest text-[10px] border-b border-slate-50 dark:border-slate-800">
                          <th className="pb-3 pr-4 font-black">Section</th>
                          <th className="pb-3 pr-4 font-black">Score</th>
                          <th className="pb-3 pr-4 font-black text-emerald-500">Correct</th>
                          <th className="pb-3 pr-4 font-black text-red-500">Incorrect</th>
                          <th className="pb-3 pr-4 font-black text-slate-400">Skipped</th>
                          <th className="pb-3 pr-4 font-black">Accuracy</th>
                          <th className="pb-3 font-black">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                        {sectionPerf.map((sec, i) => (
                          <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="py-2 pr-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">{sec.name}</td>
                            <td className="py-2 pr-4 text-slate-600 dark:text-slate-400 font-bold">{sec.score}</td>
                            <td className="py-2 pr-4 text-slate-700 dark:text-slate-300 font-medium">{sec.correct}</td>
                            <td className="py-2 pr-4 text-slate-700 dark:text-slate-300">{sec.incorrect}</td>
                            <td className="py-2 pr-4 text-slate-700 dark:text-slate-300">{sec.skipped}</td>
                            <td className="py-2 pr-4 text-slate-700 dark:text-slate-300">{sec.accuracy}%</td>
                            <td className="py-2 text-slate-600 dark:text-slate-400 whitespace-nowrap">{formatHMS(sec.timeSecs)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Lock overlay for free users */}
                  {!hasPremiumAccess && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/60 dark:bg-slate-900/60 backdrop-blur-[2px] rounded-2xl z-10">
                      <div className="flex flex-col items-center gap-2 text-center px-4">
                        <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-200 dark:shadow-indigo-900">
                          <Lock className="w-5 h-5 text-white" />
                        </div>
                        <p className="text-sm font-black text-slate-900 dark:text-white">{PURCHASES_ENABLED ? 'Section Analysis is Premium' : "Section analysis isn't in your plan"}</p>
                        {PURCHASES_ENABLED && <>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[220px] leading-relaxed">
                          See exactly which subjects are costing you marks — section by section.
                        </p>
                        <button
                          onClick={openPricingModal}
                          className="mt-1 flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-black text-xs px-5 py-2.5 rounded-xl shadow-md shadow-indigo-200 dark:shadow-indigo-900/50 transition-all"
                        >
                          <Zap className="w-3.5 h-3.5 fill-white" /> Unlock Now
                        </button>
                        </>}
                      </div>
                    </div>
                  )}

                  {hasPremiumAccess && (
                    <div className="mt-5 flex justify-center">
                      <Button
                        onClick={() => navigate(`${hideLayout ? '/mobile' : ''}/detailed-analysis/${effectiveTestId}`)}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl px-6 shadow-sm"
                      >
                        Detailed Analysis <ChevronRight className="w-4 h-4 ml-1" />
                      </Button>
                    </div>
                  )}
                </div>

              )}

              {(rankings || avgData) && ( <div> <h3 className="text-sm font-black text-slate-700 dark:text-slate-200 mb-3">Performance Comparison</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {/* You */}
                    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="font-black text-slate-800 dark:text-slate-200 text-sm">{user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'You'}</p>
                          <p className="text-xs text-slate-400 font-medium">
                            {isMock ? 'Live Mock Test' : test.subject}
                          </p>
                        </div>
                        <span className="text-2xl">🧑‍💻</span>
                      </div>
                      <div className="flex items-center gap-3 mb-3">
                        <ScoreRing score={marksObtained as number} max={maxMarks} color="#6366f1" />
                        <div>
                          <p className="text-xs text-slate-400 font-medium">Score</p>
                          <p className="text-xs text-slate-500">Out of {maxMarks}</p>
                        </div>
                      </div>
                      <div className="space-y-2 text-xs">
                        {[
                          { label: 'Correct', val: `${test.correct_answers}/${totalQs}`, color: 'bg-emerald-500' },
                          { label: 'Incorrect', val: `${test.wrong_answers}/${totalQs}`, color: 'bg-red-400' },
                          { label: 'Skipped', val: `${test.skipped_answers}/${totalQs}`, color: 'bg-slate-300' },
                          { label: 'Accuracy', val: `${accuracy}%`, color: 'bg-indigo-400' },
                        ].map(({ label, val, color }) => (
                          <div key={label}>
                            <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium mb-0.5">
                              <span>{label}</span><span className="font-bold text-slate-700 dark:text-slate-200">{val}</span>
                            </div>
                            <div className="h-0.5 bg-slate-100 dark:bg-slate-800 rounded-full"><div className={`h-full ${color} rounded-full`} style={{ width: label === 'Accuracy' ? `${accuracy}%` : `${(parseInt(val) / totalQs) * 100}%` }} /></div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Topper */}
                    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="font-black text-slate-800 dark:text-slate-200 text-sm">Topper</p>
                          <p className="text-xs text-slate-400 font-medium">Exam Stats</p>
                        </div>
                        <span className="text-2xl">🥇</span>
                      </div>
                      {topperEntry ? (() => {
                        const tScore = testConfig
                          ? Number(((topperEntry.correct_answers || 0) * testConfig.scoring.correct + (topperEntry.wrong_answers || 0) * testConfig.scoring.incorrect).toFixed(1))
                          : topperEntry.score;
                        const tCorrect = topperEntry.correct_answers || 0;
                        const tIncorrect = topperEntry.wrong_answers || 0;
                        const tSkipped = topperEntry.skipped_answers || 0;
                        const tAcc = (tCorrect + tIncorrect) > 0 ? Math.round((tCorrect / (tCorrect + tIncorrect)) * 100) : 0;
                        return (
                          <>
                            <div className="flex items-center gap-3 mb-3">
                              <ScoreRing score={tScore} max={maxMarks} color="#f59e0b" />
                              <div>
                                <p className="text-xs text-slate-400 font-medium">Score</p>
                                <p className="text-xs text-slate-500">Out of {maxMarks}</p>
                              </div>
                            </div>
                            <div className="space-y-2 text-xs">
                              {[
                                { label: 'Correct', val: `${tCorrect}/${totalQs}`, pct: tCorrect / totalQs * 100, color: 'bg-emerald-500' },
                                { label: 'Incorrect', val: `${tIncorrect}/${totalQs}`, pct: tIncorrect / totalQs * 100, color: 'bg-red-400' },
                                { label: 'Skipped', val: `${tSkipped}/${totalQs}`, pct: tSkipped / totalQs * 100, color: 'bg-slate-300' },
                                { label: 'Accuracy', val: `${tAcc}%`, pct: tAcc, color: 'bg-amber-400' },
                              ].map(({ label, val, pct, color }) => (
                                <div key={label}>
                                  <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium mb-0.5">
                                    <span>{label}</span><span className="font-bold text-slate-700 dark:text-slate-200">{val}</span>
                                  </div>
                                  <div className="h-0.5 bg-slate-100 dark:bg-slate-800 rounded-full"><div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} /></div>
                                </div>
                              ))}
                            </div>
                          </>
                        );
                      })() : <p className="text-xs text-slate-400 mt-4">No data yet</p>}
                    </div>

                    {/* Average */}
                    <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="font-black text-slate-800 dark:text-slate-200 text-sm">Average</p>
                          <p className="text-xs text-slate-400 font-medium">Exam Stats</p>
                        </div>
                        <span className="text-2xl">👥</span>
                      </div>
                      {avgData ? (() => {
                        const aScore = testConfig
                          ? Number((avgData.correct * testConfig.scoring.correct + avgData.incorrect * testConfig.scoring.incorrect).toFixed(1))
                          : avgData.score;
                        const aAcc = (avgData.correct + avgData.incorrect) > 0 ? Math.round(avgData.correct / (avgData.correct + avgData.incorrect) * 100) : 0;
                        return (
                          <>
                            <div className="flex items-center gap-3 mb-3">
                              <ScoreRing score={aScore} max={maxMarks} color="#10b981" />
                              <div>
                                <p className="text-xs text-slate-400 font-medium">Score</p>
                                <p className="text-xs text-slate-500">Out of {maxMarks}</p>
                              </div>
                            </div>
                            <div className="space-y-2 text-xs">
                              {[
                                { label: 'Correct', val: `${avgData.correct}/${totalQs}`, pct: avgData.correct / totalQs * 100, color: 'bg-emerald-500' },
                                { label: 'Incorrect', val: `${avgData.incorrect}/${totalQs}`, pct: avgData.incorrect / totalQs * 100, color: 'bg-red-400' },
                                { label: 'Skipped', val: `${avgData.skipped}/${totalQs}`, pct: avgData.skipped / totalQs * 100, color: 'bg-slate-300' },
                                { label: 'Accuracy', val: `${aAcc}%`, pct: aAcc, color: 'bg-emerald-400' },
                              ].map(({ label, val, pct, color }) => (
                                <div key={label}>
                                  <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium mb-0.5">
                                    <span>{label}</span><span className="font-bold text-slate-700 dark:text-slate-200">{val}</span>
                                  </div>
                                  <div className="h-0.5 bg-slate-100 dark:bg-slate-800 rounded-full"><div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} /></div>
                                </div>
                              ))}
                            </div>
                          </>
                        );
                      })() : <p className="text-xs text-slate-400 mt-4">No data yet</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════
              LEADERBOARD TAB (mock only)
          ══════════════════════════════════════════════════════════════ */}
          {activeTab === 'leaderboard' && isMock && (
            <div className="space-y-4">
              

              <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border shadow-sm overflow-hidden">
              <p className="text-xs text-slate-400 font-medium px-5 pt-4 pb-2">
                *Leaderboard shows top 10 students on the basis of best attempt
              </p>
              <div className="divide-y divide-slate-50 dark:divide-slate-800">
                {(rankings?.leaderboard || []).map((entry: any, idx: number) => {
                  const isMe = entry.user_id === user?.id;
                  const initials = (entry.display_name || 'A').charAt(0).toUpperCase();
                  return (
                    <div key={idx} className={cn(
                      'flex items-center gap-4 px-5 py-4 transition-colors',
                      isMe ? 'bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-400' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    )}>
                      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                        {entry.avatar_url
                          ? <img src={entry.avatar_url} alt="" className="w-full h-full object-cover" />
                          : <span className="text-slate-600 dark:text-slate-400 font-black text-sm">{initials}</span>
                        }
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn('font-black text-sm truncate', isMe ? 'text-amber-800 dark:text-amber-300' : 'text-slate-800 dark:text-slate-200')}>{entry.display_name || 'Anonymous'}</p>
                        <p className="text-xs text-slate-400 font-medium">
                          {testConfig
                            ? Number(((entry.correct_answers || 0) * testConfig.scoring.correct + (entry.wrong_answers || 0) * testConfig.scoring.incorrect).toFixed(1))
                            : entry.score} Marks • {entry.correct_answers || 0} Correct
                        </p>
                      </div>
                      {/* Rank badge */}
                      <div className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black shrink-0',
                        entry.rank === 1 ? 'bg-amber-400 text-white' :
                          entry.rank === 2 ? 'bg-slate-400 text-white' :
                            entry.rank === 3 ? 'bg-orange-400 text-white' :
                              'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                      )}>
                        {entry.rank}
                      </div>
                    </div>
                  );
                })}

                {/* Current user row if not in top 10 */}
                {(() => {
                  const inTop10 = rankings?.leaderboard?.some((e: any) => e.user_id === user?.id);
                  if (!inTop10 && rankings?.user_rank) {
                    return (
                      <div className="flex items-center gap-4 px-5 py-4 bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-400 border-t-2 border-t-amber-200 dark:border-t-amber-900">
                        <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center shrink-0">
                          <span className="text-amber-700 dark:text-amber-300 font-black text-sm">
                            {(user?.user_metadata?.display_name || user?.email || 'Y').charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1">
                          <p className="font-black text-sm text-amber-800 dark:text-amber-300">{user?.user_metadata?.display_name || 'You'}</p>
                          <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                            {marksObtained} Marks • {test.correct_answers} Correct
                          </p>
                        </div>
                        <div className="w-14 h-9 rounded-xl bg-amber-200 dark:bg-amber-900 flex items-center justify-center font-black text-sm text-amber-800 dark:text-amber-200">
                          #{rankings.user_rank}
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}
                {(!rankings || rankings.leaderboard?.length === 0) && (
                  <div className="px-5 py-12 text-center bg-white dark:bg-card rounded-2xl border border-dashed border-slate-200 dark:border-border">
                    <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3">
                      <Target className="w-6 h-6 text-slate-300" />
                    </div>
                    <p className="text-sm font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {!rankings ? 'Ranking Engine Updating...' : 'No data yet'}
                    </p>
                    <p className="text-xs text-slate-400 font-medium max-w-[240px] mx-auto">
                      {!rankings 
                        ? 'We are currently calculating your rank among other students. This usually takes a few minutes after the test completion.'
                        : 'No other students have participated in this mock session yet.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      }

      {upgradeModal}
      {reviewModal}
      </>
    );
  }
}
