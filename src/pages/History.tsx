import { usePlanAccess } from '@/hooks/usePlanAccess';
import { useState, useEffect, useRef, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
// EXAMS import removed
import Layout from '@/components/Layout';
import { History as DeskHistory } from '@/desk/progress';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  BookOpen,
  Sparkles,
  ArrowRight,
  Clock,
  ShieldX,
  CheckCircle,
  Calendar,
  ChevronRight,
  Target,
  Headphones,
  FileText,
  Mic,
  Award,
  Loader2,
  Crown,
  Filter,
  ChevronDown
} from 'lucide-react';
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
import { HistorySkeleton } from '@/components/SkeletonLoader';
import { SubjectIcon, getSubjectColorClass } from '@/components/ui/SubjectIcon';

interface TestResult {
  id: string;
  subject: string;
  topic: string | null;
  difficulty: string;
  total_questions: number;
  score: number | null;
  correct_answers: number | null;
  wrong_answers: number | null;
  skipped_answers: number | null;
  time_taken_seconds: number | null;
  time_limit_minutes: number;
  completed_at: string | null;
  test_type: string | null;
  proctoring_status: string | null;
  status: string;
  date: string;
  type?: string;
  is_manual?: boolean;
  is_full_mock?: boolean;
  overall_band?: number;
  raw_score?: number;
  max_score?: number;
  exam_type?: string;
}

export default function History() {
  const { user, profile, loading } = useAuth();
  const { activeExam, allExams } = useExam();
  const { openPricingModal } = usePricing();
  const { hasPremiumAccess } = usePlanAccess();
  const onFree = profile?.selected_plan === 'explorer' && !hasPremiumAccess;
  const freeRef = useRef(onFree);
  freeRef.current = onFree;
  const navigate = useNavigate();
  const [tests, setTests] = useState<TestResult[]>([]);
  const isIELTS = activeExam?.id === 'ielts-academic';
  const [activeTab, setActiveTab] = useState<string>(isIELTS ? 'writing' : 'practice');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (isIELTS) {
      setActiveTab('writing');
    } else {
      setActiveTab('practice');
    }
  }, [isIELTS]);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (user) {
      setReady(false);
      fetchTests().finally(() => setReady(true));
    }
  }, [user, activeExam?.id, onFree]);

  const fetchTests = async () => {
    if (!activeExam?.id) return;
    // 1. Fetch from 'tests' table (standard quizzes)
    const examIds = [activeExam.id];
    if (activeExam.id === 'cent-s-prep') examIds.push('cent-s');
    if (activeExam.id === 'imat-prep') examIds.push('imat');
    if (activeExam.id === 'til-i-prep') examIds.push('til-i');

    const { data: testsData } = await (supabase as any)
      .from('tests')
      .select('*, mock_sessions(title)')
      .eq('user_id', user?.id)
      .in('exam_type', examIds)
      .neq('status', 'in_progress') // Exclude in-progress / resumed tests
      .or('proctoring_status.is.null,proctoring_status.not.in.(disqualified,failed)') // Exclude proctoring violations
      .order('completed_at', { ascending: false });

    // 2. Fetch IELTS-specific data only when active exam is IELTS
    let writingData = null;
    let readingData = null;
    let listeningData = null;
    let speakingData = null;
    let mockData = null;

    if (isIELTS) {
      const [writingRes, readingRes, listeningRes, speakingRes, mockRes] = await Promise.all([
        (supabase as any)
          .from('writing_submissions')
          .select('id, content, word_count, created_at, writing_feedback(overall_score)')
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false }),
        (supabase as any)
          .from('reading_submissions')
          .select('*')
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false }),
        (supabase as any)
          .from('listening_submissions')
          .select('*')
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false }),
        (supabase as any)
          .from('speaking_sessions')
          .select('id, started_at, speaking_scores(overall_score)')
          .eq('candidate_id', user?.id)
          .order('started_at', { ascending: false }),
        (supabase as any)
          .from('mock_exam_submissions')
          .select('*, mock_sessions(title), reading_submissions(score, status), listening_submissions(score, status)')
          .eq('user_id', user?.id)
          .order('created_at', { ascending: false })
      ]);
      writingData = writingRes.data;
      readingData = readingRes.data;
      listeningData = listeningRes.data;
      speakingData = speakingRes.data;
      mockData = mockRes.data;
    }

    let unifiedTests: any[] = [];

    if (testsData) {
      const testsWithRawScores = await Promise.all(
        testsData.map(async (t: any) => {
          let rawScore = undefined;
          let maxScore = undefined;
          const examId = t.exam_type;

          // Calculate raw score for all CENT-S and IMAT tests (both practice and mock)
          if (t.exam_type) {
            const examConfig = allExams[t.exam_type] || activeExam || Object.values(allExams)[0];

            if (examConfig) {
              const correct = t.correct_answers || 0;
              const wrong = t.wrong_answers || 0;
              const skipped = t.skipped_answers || 0;
              const total = t.total_questions || (correct + wrong + skipped);

              maxScore = total * examConfig.scoring.correct;
              rawScore = (correct * examConfig.scoring.correct) +
                (wrong * examConfig.scoring.incorrect) +
                (skipped * examConfig.scoring.skipped);
              rawScore = Number(rawScore.toFixed(2));
            }
          }

          // Robust Title Resolution for History
          const examConfig = allExams[t.exam_type] || activeExam || Object.values(allExams)[0];
          const examName = examConfig?.name || t.exam_type?.toUpperCase() || 'Exam';
          let displaySubject = t.subject || 'Test';

          if (t.is_mock) {
            const sessionData = Array.isArray(t.mock_sessions) ? t.mock_sessions[0] : t.mock_sessions;
            const sessionTitle = sessionData?.title;
            if (sessionTitle) {
              const isGenericSubject = !t.subject || 
                                      t.subject === 'All Subjects' || 
                                      t.subject === 'International Mock' ||
                                      t.subject.toLowerCase() === examName.toLowerCase() ||
                                      sessionTitle.toLowerCase().includes(t.subject.toLowerCase());
              
              displaySubject = isGenericSubject ? sessionTitle : `${sessionTitle} - ${t.subject}`;
            } else if (!t.subject || t.subject === 'All Subjects' || t.subject === 'International Mock') {
              displaySubject = `${examName} Mock Test`;
            }
          }

          return {
            ...t,
            subject: displaySubject,
            type: t.is_mock ? 'mock' : (t.test_type || (t.is_manual ? 'Writing' : 'Practice')),
            date: t.completed_at || t.started_at,
            raw_score: rawScore,
            max_score: maxScore,
            exam_type: examId
          };
        })
      );
      unifiedTests = [...unifiedTests, ...testsWithRawScores];
    }

    if (writingData) {
      unifiedTests = [...unifiedTests, ...writingData.map((w: any) => ({
        id: w.id,
        subject: 'IELTS Writing',
        type: 'Writing',
        score: w.writing_feedback?.[0]?.overall_score || null,
        status: w.writing_feedback?.[0] ? 'completed' : 'pending',
        date: w.created_at,
        is_manual: true
      }))];
    }

    if (readingData) {
      unifiedTests = [...unifiedTests, ...readingData.map((r: any) => ({
        id: r.id,
        subject: 'IELTS Reading',
        type: 'Reading',
        score: r.score,
        status: r.status,
        date: r.created_at,
        is_manual: true
      }))];
    }

    if (listeningData) {
      unifiedTests = [...unifiedTests, ...listeningData.map((l: any) => ({
        id: l.id,
        subject: 'IELTS Listening',
        type: 'Listening',
        score: l.score,
        status: l.status,
        date: l.created_at,
        is_manual: true
      }))];
    }

    if (speakingData) {
      unifiedTests = [...unifiedTests, ...speakingData.map((s: any) => ({
        id: s.id,
        subject: 'IELTS Speaking',
        type: 'Speaking',
        score: s.speaking_scores?.[0]
          ? Math.round((parseFloat(s.speaking_scores[0].fluency_score) +
            parseFloat(s.speaking_scores[0].vocabulary_score) +
            parseFloat(s.speaking_scores[0].grammar_score) +
            parseFloat(s.speaking_scores[0].pronunciation_score)) / 4 * 2) / 2
          : null,
        status: s.speaking_scores?.[0] ? 'completed' : 'pending',
        date: s.created_at,
        is_manual: true
      }))];
    }

    if (mockData) {
      unifiedTests = [...unifiedTests, ...mockData.map((m: any) => {
        // Correctly aggregate IELTS mock scores for immediate feedback
        const rScore = m.reading_submissions?.[0]?.score || 0;
        const lScore = m.listening_submissions?.[0]?.score || 0;

        return {
          id: m.id,
          subject: m.mock_sessions?.title || 'IELTS Mock Exam',
          type: 'Full Mock',
          score: m.overall_band || null,
          reading_band: m.reading_band,
          listening_band: m.listening_band,
          writing_band: m.writing_band,
          correct_answers: rScore + lScore, // Combine for IELTS
          status: m.status,
          date: m.started_at,
          is_manual: true,
          is_full_mock: true
        };
      })];
    }

    // Cleanup history logic removed to keep all historical tests


    // ── Deduplicate mock tests: show ONE card per mock session ──────────────────
    // Group by session_id (for live mocks) or by subject (for practice mocks).
    // Keep the attempt that has session_id set (for consistent dropdown), 
    // otherwise keep the latest (first in the already-sorted list).
    const rawMocks = unifiedTests.filter(t => t.type === 'mock' || t.type === 'Full Mock' || (isIELTS && t.subject.includes('IELTS')));
    const dedupedMocks = (() => {
      const seen = new Map<string, any>(); // key → best record to show
      for (const t of rawMocks) {
        // Grouping key: strictly use resolved subject name to combine identical mocks (with/without session_id)
        const key = t.subject || t.id;
        if (!seen.has(key)) {
          seen.set(key, t); // first = latest (list is already newest-first)
        } else {
          // Prefer the record that has session_id (gives full dropdown)
          const existing = seen.get(key)!;
          if (!existing.session_id && t.session_id) {
            seen.set(key, t);
          }
        }
      }
      return Array.from(seen.values());
    })();

    // Keep all historical tests instead of limiting to 10
    const practicePool = unifiedTests.filter(t => t.type !== 'mock' && t.type !== 'Full Mock' && !t.subject.includes('IELTS'));
    const mockPool = dedupedMocks;

    const finalTests = [...practicePool, ...mockPool].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Apply Free Tier Limitation on top if needed
    const isExplorer = freeRef.current;
    if (isExplorer) {
      if (isIELTS) {
        const reading = finalTests.filter(t => t.type === 'Reading').slice(0, 2);
        const listening = finalTests.filter(t => t.type === 'Listening').slice(0, 2);
        const writing = finalTests.filter(t => t.type === 'Writing').slice(0, 2);
        const speaking = finalTests.filter(t => t.type === 'Speaking').slice(0, 2);
        const mocks = finalTests.filter(t => t.is_full_mock).slice(0, 2);
        setTests([...reading, ...listening, ...writing, ...speaking, ...mocks]);
      } else {
        const practice = finalTests.filter(t => t.type !== 'mock' && !t.subject.includes('IELTS')).slice(0, 2);
        const official = finalTests.filter(t => t.type === 'mock' || t.subject.includes('IELTS')).slice(0, 2);
        setTests([...practice, ...official]);
      }
    } else {
      setTests(finalTests);
    }
  };

  const openResult = (result: TestResult) => {
    if (result.is_full_mock) return navigate(`/mock-results/${result.id}`);
    if (result.is_manual) {
      if (result.type === 'Writing') navigate(`/writing/results/${result.id}`);
      if (result.type === 'Reading') navigate(`/reading/results/${result.id}`);
      if (result.type === 'Listening') navigate(`/listening/results/${result.id}`);
      if (result.type === 'Speaking') navigate(`/speaking/${result.id}`);
    } else navigate(`/results/${result.id}`);
  };

  const practiceTests = tests.filter(t => t.type !== 'mock' && t.type !== 'Full Mock' && !t.subject.includes('IELTS'));
  const officialTests = tests.filter(t => t.type === 'mock' || t.type === 'Full Mock' || (isIELTS && t.subject.includes('IELTS')));
  const part = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' }[activeTab];

  return (
    <Layout>
      <DeskHistory loading={loading || !ready} ielts={isIELTS} tab={activeTab} setTab={setActiveTab} practice={practiceTests} mocks={officialTests}
        other={part ? tests.filter(t => t.type === part) : tests.filter(t => t.is_full_mock)} open={openResult} limited={onFree && tests.length > 0} upgrade={openPricingModal} />
    </Layout>
  );
}
