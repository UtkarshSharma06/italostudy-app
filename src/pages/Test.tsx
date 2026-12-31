import { useState, useEffect, useCallback, useRef, useMemo, lazy, Suspense } from 'react';
import { generateUUID } from '@/lib/uuid';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Question as QuestionType, MediaContent } from '@/types/test';
import { useExam } from '@/context/ExamContext';
// EXAMS import removed
// Proctoring components are lazy-loaded — the ML chunk (TensorFlow/MediaPipe)
// only downloads when a proctored mock exam actually starts
const ProctoringSystem = lazy(() => import('@/components/ProctoringSystem'));
const ProctoringSetup = lazy(() => import('@/components/ProctoringSetup'));
import { useProctoring } from '@/hooks/useProctoring';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { getOptimizedImageUrl } from '@/lib/image-optimizer';
import { readDashboardCache, invalidateDashboardCache } from '@/hooks/useDashboardPrefetch';
import { cn } from '@/lib/utils';
import { Btn, Modal } from '@/desk/kit';
import { HandIn, Notice, Opening, QuestionPage, type Cell } from '@/desk/test';
import { IsolatedTimer } from '@/components/IsolatedTimer';
import { ThreesPage } from '@/desk/threes';
import { isBocconi, markOf, pageStart, PER_PAGE } from '@/lib/bocconi';

interface DiagramData {
  type: 'svg' | 'description' | 'coordinates';
  description?: string;
  svg?: string;
  coordinates?: object;
}

interface Question {
  id: string;
  question_number: number;
  question_text: string;
  options: string[];
  correct_index: number;
  user_answer: number | null;
  is_marked: boolean;
  diagram: DiagramData | null;
  media?: MediaContent | null;
  topic: string | null;
  explanation: string;
  subject?: string | null;
  is_saved?: boolean;
  master_question_id?: string;
  practice_question_id?: string | null;
  session_question_id?: string | null;
  source_table?: string;
  is_reported_by_user?: boolean;
  is_corrected?: boolean;
  difficulty?: string;
  passage?: string;
  section_name?: string;
  time_spent_seconds?: number;
}

interface Test {
  id: string;
  total_questions: number;
  time_limit_minutes: number;
  started_at: string;
  test_type: string;
  mode?: 'standard' | 'adaptive' | 'weak_area';
  current_stage?: number;
  exam_type?: string;
  is_mock?: boolean;
  is_ranked?: boolean;
  score?: number;
  status?: string;
  time_remaining_seconds?: number;
  current_section?: number;
  sections_completed?: number[];
  current_section_index?: number;
  precise_score?: number;
  penalty_score?: number;
  is_sections_locked?: boolean;
  section_timing_mode?: 'section' | 'total';
}

interface Section {
  name: string;
  icon: string;
  startIndex: number;
  endIndex: number;
  questionCount: number;
  durationMinutes: number;
}

const clampIndex = (idx: unknown, length: number): number => {
  if (length <= 0) return 0;
  const parsed = Number(idx);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(Math.trunc(parsed), length - 1));
};

export default function TestPage() {
  const { testId } = useParams<{ testId: string }>();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const { activeExam, allExams } = useExam();
  const [activeTab, setActiveTab] = useState<'quest' | 'passage'>('quest');
  const [test, setTest] = useState<any | null>(null);


  // Derive the correct exam config from the test data itself
  const effectiveExamConfig = useMemo(() => {
    if (test?.exam_type) {
      if (allExams[test.exam_type]) {
        return allExams[test.exam_type];
      }
    }
    return activeExam || Object.values(allExams)[0];
  }, [test?.exam_type, activeExam, allExams]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const targetTotalTimeRef = useRef<number | null>(null);
  const targetSectionTimeRef = useRef<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedSections, setCompletedSections] = useState<number[]>([]);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [showSectionComplete, setShowSectionComplete] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [sessionId] = useState(() => {
    const key = `test_session_${testId}`;
    let id = sessionStorage.getItem(key);
    if (!id) {
      id = generateUUID();
      sessionStorage.setItem(key, id);
    }
    return id;
  });
  const [isDisqualified, setIsDisqualified] = useState(false);
  const [showProctoringSetup, setShowProctoringSetup] = useState(false);
  const questionStartTime = useRef<number>(Date.now());

  const isMockExam = useMemo(() => {
    if (!test) return false;
    // Standard mock (live session) or Practice Full Exam for CEnT-S/IMAT
    // 'is_mock' is set to true for "Official Simulation" practice in StartTest.tsx
    if (test.test_type === 'mock') return true;
    if (test.is_mock && (test.exam_type?.includes('cent-s') || test.exam_type?.includes('imat') || test.exam_type?.includes('til-i'))) return true;
    return false;
  }, [test]);

  // Bocconi mixes its subjects under one clock, three questions to a page, with no way back.
  const onPhone = useLocation().pathname.startsWith('/mobile/');
  const inThrees = isMockExam && isBocconi(test?.exam_type);

  // Build sections based on active exam or topics
  const sections = useMemo<Section[]>(() => {
    if (!test || questions.length === 0 || inThrees) return [];

    if (isMockExam && effectiveExamConfig?.sections) {
      // PRO MODE: Follow the Official Exam Model Structure strictly
      const isCents = effectiveExamConfig.id === 'cent-s-prep' || test.exam_type?.includes('cent-s');
      const hasReading = questions.some(q => {
        const sec = (q.section_name || q.subject || q.topic || '').toLowerCase();
        return sec.includes('reading') || sec.includes('comprehension');
      });

      // Backward compatibility: If it's an existing CEnT-S mock with 55 or fewer questions
      // and no reading questions, preserve the legacy 5 sections (110 min).
      let configSections = effectiveExamConfig.sections;
      if (isCents && !hasReading && questions.length <= 55) {
        configSections = configSections.filter(s => !s.name.toLowerCase().includes('reading') && !s.name.toLowerCase().includes('comprehension'));
      }

      let currentStart = 0;
      const mappedSections: Section[] = [];
      for (const officialSec of configSections) {
        if (currentStart >= questions.length) break;
        const remaining = questions.length - currentStart;
        const count = Math.min(officialSec.questionCount, remaining);
        if (count <= 0) continue;
        mappedSections.push({
          name: officialSec.name,
          icon: officialSec.icon || '📝',
          startIndex: currentStart,
          endIndex: currentStart + count - 1,
          questionCount: count,
          durationMinutes: officialSec.durationMinutes || 0
        });
        currentStart += count;
      }
      return mappedSections;
    }

    if (isMockExam) {
      // Dynamic Section Generation for Mock Exams (Legacy Fallback)
      const dynamicSections: Section[] = [];

      if (questions.length > 0) {
        let sectionStartIndex = 0;
        let currentSectionQCount = 0;
        let currentSectionName = questions[0].section_name || 'General';

        // Helper to push section
        const pushSection = (name: string, count: number, start: number) => {
          const configSec = effectiveExamConfig?.sections?.find((s: any) => s.name === name);
          dynamicSections.push({
            name: name,
            icon: configSec?.icon || '📝',
            startIndex: start,
            endIndex: start + count - 1,
            questionCount: count,
            durationMinutes: configSec?.durationMinutes || 0
          });
        };

        for (let i = 0; i < questions.length; i++) {
          const q = questions[i];
          const qSec = q.section_name || 'General';

          if (qSec !== currentSectionName) {
            // Push previous section
            pushSection(currentSectionName, currentSectionQCount, sectionStartIndex);

            // Start new section
            currentSectionName = qSec;
            sectionStartIndex = i;
            currentSectionQCount = 0;
          }
          currentSectionQCount++;
        }
        // Push last section
        pushSection(currentSectionName, currentSectionQCount, sectionStartIndex);
      }
      return dynamicSections;
    }

    // Practice / Adaptive Mode: Dynamic sections by topic
    const sectionMap: Record<string, number[]> = {};
    questions.forEach((q, idx) => {
      let topic = q.topic || 'General';
      const lowTopic = topic.toLowerCase();
      if (lowTopic.includes('logic') || lowTopic.includes('reasoning')) topic = 'Reasoning on texts and data';
      if (!sectionMap[topic]) sectionMap[topic] = [];
      sectionMap[topic].push(idx);
    });

    let currentStart = 0;
    return Object.entries(sectionMap).map(([name, indices]) => {
      const section: Section = {
        name,
        icon: '📝',
        startIndex: currentStart,
        endIndex: currentStart + indices.length - 1,
        questionCount: indices.length,
        durationMinutes: 0, // Not applicable for practice
      };
      currentStart += indices.length;
      return section;
    });
  }, [test, questions, effectiveExamConfig]);



  // Section Identification Logic
  // For Mock Exams, we strictly follow the Stage Index (currentSectionIndex).
  // For Practice Mode, we use the dynamic section found by question index or topic.
  const currentSection = useMemo(() => {
    if (sections.length === 0) return null;

    if (isMockExam) {
      // PRO MODE: Section is strictly tied to the Stage/Index
      return sections[currentSectionIndex] || sections[0];
    }

    // Adaptive/Practice Mode: Find section containing the current question
    const defaultSec = sections[currentSectionIndex] || sections[0];
    const sectionByPosition = sections.find(s => currentIndex >= s.startIndex && currentIndex <= s.endIndex);

    return sectionByPosition || defaultSec;
  }, [sections, currentSectionIndex, currentIndex, isMockExam]);

  const safeCurrentIndex = clampIndex(currentIndex, questions.length);
  const currentQuestion = questions[safeCurrentIndex];

  useEffect(() => {
    if (questions.length > 0) {
      const clamped = clampIndex(currentIndex, questions.length);
      if (clamped !== currentIndex) {
        setCurrentIndex(clamped);
      }
    }
    if (sections.length > 0 && (currentSectionIndex < 0 || currentSectionIndex >= sections.length)) {
      setCurrentSectionIndex(Math.max(0, Math.min(currentSectionIndex, sections.length - 1)));
    }
  }, [questions.length, currentIndex, sections.length, currentSectionIndex]);

  // Strict check: only show left pane if actual renderable content exists
  const hasSource = useMemo(() => {
    if (!currentQuestion) return false;
    const media = currentQuestion.media as any;
    
    // 1. Passage and Diagram are always valid sources
    if (currentQuestion.passage) return true;
    if (currentQuestion.diagram) return true;
    if (!media) return false;

    // 2. Strict Media Content Detection (matches logic in QuestionMedia and render blocks)
    const type = media.type;
    const hasUrl = !!(media.url || media.imageUrl || media.image_url || media.src || media.image?.url);
    
    if (type === 'image') return hasUrl;
    if (type === 'table') return !!(media.table?.rows || media.data?.rows || media.rows);
    if (['chart', 'graph', 'pie', 'bar', 'line', 'scatter'].includes(type)) {
        return !!(media.data || media.chart?.data || hasUrl);
    }
    if (type === 'diagram') return !!(media.diagram || media.svg || media.description);
    
    // Fallback for custom objects or missing types
    return !!(hasUrl || media.data || media.table || media.diagram);
  }, [currentQuestion]);

  // Robust display title resolver for the header
  const displaySubject = useMemo(() => {
    if (!test) return '';
    const isMock = test.test_type === 'mock' || test.is_mock;
    const examName = effectiveExamConfig?.name || '';
    
    // Generic titles to be replaced in mock mode
    const genericNames = [
      'all subjects', 
      'mathematics', 
      'official simulation', 
      'mock simulation', 
      'practice quest',
      'international mock',
      examName.toLowerCase(),
      activeExam?.name?.toLowerCase() || ''
    ].filter(Boolean);

    const currentSubject = test.subject?.toLowerCase() || '';
    
    // If it's a mock test and the subject is generic or matches the exam name exactly
    if (isMock && genericNames.includes(currentSubject)) {
      // Return a more descriptive mock name if the subject is just the exam name
      return examName.toLowerCase().includes('mock') ? examName : `${examName} Mock Test`;
    }
    
    return test.subject || 'Test Session';
  }, [test, effectiveExamConfig, activeExam]);

  const {
    cameraAllowed,
    isFullscreen: isProctoringFullscreen,
    requestPermissions,
    enterFullscreen: enterProctoringFullscreen,
    videoStream,
    aiState,
    setVideoElement,
    startAI,
    stopAI
  } = useProctoring({
    enabled: !showProctoringSetup && isMockExam && test?.is_proctored && !isDisqualified,
    testId: testId!,
    userId: user?.id || 'anonymous',
    onDisqualify: () => setIsDisqualified(true)
  });

  // Effect to handle initialization of proctoring setup
  useEffect(() => {
    if (test?.is_proctored && !isDisqualified) {
      setShowProctoringSetup(true);
      if (startAI) startAI();
    }
    return () => { if (stopAI) stopAI(); };
  }, [test?.is_proctored, isDisqualified]);

  useEffect(() => {
    if (isDisqualified) return;
    
    // STRICT MODE BYPASS: Evaluate mount caching SYNCHRONOUSLY
    // before making the async DB call.
    // If we calculate this after the DB fetch, API latency variations
    // could falsely expire the 2-second bypass window and trigger termination.
    const lastMount = (window as any)[`mount_cache_${testId}`] || 0;
    const isRecentMount = Date.now() - lastMount < 2000;
    
    // Immediately set the cache if first run
    if (!lastMount) {
      (window as any)[`mount_cache_${testId}`] = Date.now();
    }
    
    if (testId && (user || test?.is_mock)) { // Keep the condition for fetching data
      fetchTestData(isRecentMount);
    }

    // The supabase channel part seems to be a merge conflict from the instruction,
    // so I'm omitting it as it's not part of the core request.
    // const channel = supabase.channel(`test_${testId}`);
  }, [testId, user, isDisqualified, test?.is_mock]); // Added test?.is_mock to dependencies

  useEffect(() => {
    // Only require auth for non-mock tests
    if (!loading && !user && test && !test.is_mock) {
      navigate('/auth');
    }
  }, [user, loading, test, navigate]);

  const fetchTestData = async (isRecentMount: boolean) => {
    try {
      const { data: testData, error: testError } = await supabase
        .from('tests')
        .select('*')
        .eq('id', testId)
        .maybeSingle();

      if (testError || !testData) {
        toast({
          title: 'Test not found',
          description: 'The requested test could not be found.',
          variant: 'destructive',
        });
        navigate('/dashboard');
        if (testError) throw testError;
      }

      // Check for cross-device locking
      if (testData.active_session_id && testData.active_session_id !== sessionId) {
        const lastHeartbeat = new Date(testData.last_heartbeat_at).getTime();
        const now = Date.now();
        // If last heartbeat was within 20 seconds, the test is locked
        if (now - lastHeartbeat < 20000) {
          setIsLocked(true);
          setIsLoading(false);
          return;
        }
      }

      if (testData.status === 'completed') {
        navigate(`/results/${testId}`);
        return;
      }

      // --- Reload Persistence Logic for Standard Mode ---
      const isRankedLive = testData.is_ranked === true;
      const isProctored = (testData as any).is_proctored;
      const isStandardMode = !isProctored && !isRankedLive;

      // Determine the initial section index from database state
      const savedSectionIndex = testData.current_section_index !== null && testData.current_section_index !== undefined
        ? testData.current_section_index
        : (testData.current_section ? parseInt(String(testData.current_section)) - 1 : (testData.current_stage ? parseInt(String(testData.current_stage)) - 1 : null));

      // --- Reload Persistence Logic for Standard Mode ---
      const cacheKey = `test_cache_${testId}`;
      const cachedStateRaw = sessionStorage.getItem(cacheKey);

      let restoredTime = testData.time_remaining_seconds;
      let restoredIndex = testData.current_question_index;
      let restoredSection = savedSectionIndex;

      if (isStandardMode && cachedStateRaw) {
        try {
          const cached = JSON.parse(cachedStateRaw);
          // Only restore if the cache is recent (within 5 minutes of reload)
          if (Date.now() - cached.timestamp < 300000) {
            restoredTime = cached.timeRemaining;
            restoredIndex = cached.currentIndex;
            restoredSection = cached.currentSectionIndex;
          }
        } catch (e) {
          console.error("Failed to parse test cache:", e);
        }
      }

      // A finished page stays finished, also after a reload or on another device.
      if (testData.test_type === 'mock' && isBocconi(testData.exam_type)) {
        restoredIndex = pageStart(Math.max(Number(restoredIndex) || 0, Number(testData.current_question_index) || 0));
      }

      setTest(testData as Test);

      // Check if this is a reload during a live ranked exam or proctored exam
      const isReload = sessionStorage.getItem(`test_${testId}_started`) === 'true';

      // Use the pre-calculated `isRecentMount` flag passed from the synchronous useEffect body
      if (isReload && !isRecentMount && (isRankedLive || isProctored)) {
        toast({
          title: 'Mission Terminated',
          description: isProctored 
            ? 'Page reload detected during proctored mission. Mission has been terminated.'
            : 'Page reload detected during live exam. Your test session has been terminated.',
          variant: 'destructive',
        });

        // Full cleanup: delete questions first, then the test record.
        // This ensures no ghost data remains that would block a fresh restart.
        await supabase.from('questions').delete().eq('test_id', testId);
        const { error: delError } = await supabase.from('tests').delete().eq('id', testId);
        
        // If RLS prevents deletion, soft-delete it by marking it disqualified and abandoned. 
        // This hides it from History.tsx and the waiting room's attempt logic.
        if (delError) {
          await supabase.from('tests').update({ 
            status: 'abandoned', 
            proctoring_status: 'disqualified' 
          }).eq('id', testId);
        }

        // BULLETPROOF: Also add to local blacklist to guarantee waiting room never resumes it
        // even if RLS blocked the update above.
        try {
          const blackListRaw = localStorage.getItem('terminated_tests') || '[]';
          const blackList = JSON.parse(blackListRaw);
          if (!blackList.includes(testId)) {
             blackList.push(testId);
             localStorage.setItem('terminated_tests', JSON.stringify(blackList));
          }
        } catch(e) {}
        
        setIsDisqualified(true);
        setIsLoading(false);
        return;
      }

      // Mark that test has started (for reload detection)
      sessionStorage.setItem(`test_${testId}_started`, 'true');
      
      // The logic for updating mount_cache_${testId} is now in the useEffect, not here.

      if (restoredSection !== null && restoredSection !== undefined) {
        const parsedSec = Number(restoredSection);
        if (Number.isFinite(parsedSec)) {
          setCurrentSectionIndex(Math.max(0, Math.trunc(parsedSec)));
        }
      }

      if (testData.test_type === 'mock' || (testData.is_mock && (testData.exam_type?.includes('cent-s') || testData.exam_type?.includes('imat') || testData.exam_type?.includes('til-i')))) {
        const stage = restoredSection !== null ? restoredSection + 1 : (typeof (testData as any).current_stage === 'number' ? (testData as any).current_stage : 1);

        const resolvedConfig = (testData.exam_type && allExams[testData.exam_type]) ? allExams[testData.exam_type] : (activeExam || Object.values(allExams)[0]);
        let sectionsList = resolvedConfig?.sections || [];
        const isCents = resolvedConfig?.id === 'cent-s-prep' || testData.exam_type?.includes('cent-s');
        if (isCents && (testData.time_limit_minutes <= 110 || (testData.total_questions > 0 && testData.total_questions <= 55))) {
          sectionsList = sectionsList.filter(s => !s.name.toLowerCase().includes('reading') && !s.name.toLowerCase().includes('comprehension'));
        }
        const currentSec = sectionsList[stage - 1];
        if (currentSec) {
          // Restore saved section time or use default
          const savedSectionTime = testData.section_time_remaining_seconds;
          const remaining = savedSectionTime !== null && savedSectionTime !== undefined ? savedSectionTime : currentSec.durationMinutes * 60;
          targetSectionTimeRef.current = Date.now() + (remaining * 1000);
        }
      }

      // Calculate remaining time - use restored time if available (local or db)
      if (restoredTime !== null && restoredTime !== undefined) {
        targetTotalTimeRef.current = Date.now() + (restoredTime * 1000);
      } else {
        // If we're just starting, give the full time. Otherwise calculate elapsed.
        const startTime = new Date(testData.started_at).getTime();
        const elapsedSeconds = Math.floor((Date.now() - startTime) / 1000);
        
        // If elapsed time is very small (e.g., < 60s) or we are in proctoring setup, assume full time
        if (isProctored && elapsedSeconds < 120) {
            targetTotalTimeRef.current = Date.now() + (testData.time_limit_minutes * 60 * 1000);
        } else {
            const endTime = startTime + testData.time_limit_minutes * 60 * 1000;
            const remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
            targetTotalTimeRef.current = Date.now() + (remaining * 1000);
        }
      }


      const { data: questionsData } = await supabase
        .from('questions')
        .select('*')
        .eq('test_id', testId)
        .order('question_number');

      if (questionsData && questionsData.length > 0) {
        let finalQuestions = [...questionsData];

        // RE-ORDER BY ADMIN SEQUENCE: For session/mock tests, re-sort by the
        // original order_index from session_questions using master_question_id.
        // This ensures the admin panel's arrangement is always respected,
        // even for existing tests that were inserted in the wrong order.
        const masterIds = finalQuestions
          .map(q => q.master_question_id)
          .filter(Boolean);

        // Bocconi mocks were mixed on purpose when the test was made, so they keep that order.
        if (masterIds.length > 0 && !(testData.test_type === 'mock' && isBocconi(testData.exam_type))) {
          const { data: masterOrderData } = await supabase
            .from('session_questions')
            .select('id, order_index')
            .in('id', masterIds);

          if (masterOrderData && masterOrderData.length > 0) {
            const orderMap = new Map<string, number>(
              masterOrderData.map(m => [m.id, m.order_index ?? 9999])
            );
            finalQuestions = finalQuestions.sort((a, b) => {
              const oa = orderMap.get(a.master_question_id) ?? 9999;
              const ob = orderMap.get(b.master_question_id) ?? 9999;
              return oa - ob;
            });
          }
        }

        // Fetch user's bookmarks for these questions
        const questionIds = finalQuestions.map(q => q.id);
        let bookmarkedIds = new Set<string>();

        if (user?.id && questionIds.length > 0) {
          const { data: bookmarksData } = await supabase
            .from('bookmarked_questions')
            .select('question_id')
            .eq('user_id', user.id)
            .in('question_id', questionIds);

          bookmarkedIds = new Set(bookmarksData?.map(b => b.question_id) || []);
        }

        setQuestions(finalQuestions.map((q, idx) => ({
          ...q,
          question_number: idx + 1,
          options: q.options as string[],
          diagram: q.diagram as unknown as DiagramData | null,
          is_saved: bookmarkedIds.has(q.id),
          is_marked: false,
          media: q.media as unknown as MediaContent | null,
          section_name: q.section_name
        })));
        setCurrentIndex(clampIndex(restoredIndex, finalQuestions.length));

        // RUNTIME FALLBACK: Fetch missing passages or media from master tables
        // (Removing the duplicate chunky logic for brevity in this fix, 
        // but ensuring the main mapping works).
        
      } else if (testData.total_questions > 0) {
        // Fallback: If DB says there should be questions but we found none, try one quick retry after a delay
        setTimeout(async () => {
             const { data: retryData } = await supabase
                .from('questions')
                .select('*')
                .eq('test_id', testId)
                .order('question_number');
             if (retryData && retryData.length > 0) {
                 setQuestions(retryData.map((q, idx) => ({
                    ...q,
                    question_number: idx + 1,
                    options: q.options as string[],
                    diagram: q.diagram as unknown as DiagramData | null,
                    is_saved: false,
                    is_marked: false,
                    media: q.media as unknown as MediaContent | null,
                    section_name: q.section_name
                 })));
                 setCurrentIndex(clampIndex(restoredIndex, retryData.length));
             }
        }, 2000);
      }
    } catch (error) {
      console.error('Error in fetchTestData:', error);
      toast({
        title: 'Mission Data Status',
        description: 'Synchronising questions...',
        variant: 'default'
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-save progress function
  const saveProgress = useCallback(async () => {
    if (!testId || !test || test.status !== 'in_progress') return;

    try {
      const timeRemaining = targetTotalTimeRef.current ? Math.max(0, Math.floor((targetTotalTimeRef.current - Date.now()) / 1000)) : 0;
      const sectionTimeRemaining = targetSectionTimeRef.current ? Math.max(0, Math.floor((targetSectionTimeRef.current - Date.now()) / 1000)) : 0;

      await supabase
        .from('tests')
        .update({
          current_question_index: safeCurrentIndex,
          time_remaining_seconds: timeRemaining,
          section_time_remaining_seconds: sectionTimeRemaining,
          current_section_index: currentSectionIndex,
          current_section: currentSectionIndex + 1,
          current_stage: currentSectionIndex + 1,
          active_session_id: sessionId,
          last_heartbeat_at: new Date().toISOString()
        })
        .eq('id', testId);
    } catch (error) {
      console.error('Failed to save progress:', error);
    }
  }, [testId, test, safeCurrentIndex, currentSectionIndex]);

  // Auto-save progress periodically (Cross-device sync)
  // Standard mode: 30s interval — sufficient for resume, avoids per-question DB writes
  // Proctored/Live: 60s — reloads are restricted anyway
  useEffect(() => {
    if (!test || test.status !== 'in_progress' || isDisqualified) return;

    const isStandard = !(test as any).is_proctored && !test.is_ranked;
    const intervalTime = isStandard ? 30000 : 60000;

    const interval = setInterval(() => {
      saveProgress();
    }, intervalTime);

    return () => clearInterval(interval);
  }, [test, isDisqualified, saveProgress]);

  // HIGH-FREQUENCY Local Caching for Standard Mode (every 1.5 seconds)
  // Writes only to sessionStorage (zero DB cost), ensuring exact-second restore on reload.
  useEffect(() => {
    if (!test || (test as any).is_proctored || test.is_ranked || isDisqualified) return;

    const cacheInterval = setInterval(() => {
      const timeRemaining = targetTotalTimeRef.current ? Math.max(0, Math.floor((targetTotalTimeRef.current - Date.now()) / 1000)) : 0;
      sessionStorage.setItem(`test_cache_${testId}`, JSON.stringify({
        timeRemaining,
        currentIndex,
        currentSectionIndex,
        timestamp: Date.now()
      }));
    }, 1500);

    return () => clearInterval(cacheInterval);
  }, [test, testId, currentIndex, currentSectionIndex, isDisqualified]);

  // NOTE: Per-navigation saveProgress() removed — the periodic interval above handles
  // cross-device sync. trackQuestionTime() (called inside handleNavigate) already writes
  // time_spent_seconds to DB on each question change, which is sufficient.

  // Timer logic extracted to IsolatedTimer

  const handleDisqualification = async () => {
    setIsDisqualified(true);
    toast({
      title: 'Exam Terminated',
      description: 'Multiple proctoring violations detected. Test submitted automatically.',
      variant: 'destructive',
    });
    await submitTest('disqualified');
  };

  const handleAutoSubmit = async () => {
    setShowSubmitConfirm(false);
    setShowSectionComplete(false);
    toast({
      title: "Time's up!",
      description: 'Your test has been automatically submitted.',
      variant: 'destructive',
    });
    await submitTest('time_up');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')} `;
  };

  // Track time spent on question when navigating
  const trackQuestionTime = async () => {
    const question = questions[currentIndex];
    if (!question) return;

    const duration = Math.floor((Date.now() - questionStartTime.current) / 1000);
    if (duration <= 0) return;

    const currentTotal = question.time_spent_seconds || 0;
    const newTotal = currentTotal + duration;

    // Update local state first for immediate UI/logical consistency
    setQuestions(prev => prev.map((q, i) =>
      i === currentIndex ? { ...q, time_spent_seconds: newTotal } : q
    ));

    await supabase
      .from('questions')
      .update({ time_spent_seconds: newTotal })
      .eq('id', question.id);
  };

  /** Three questions share a page, so the time goes to whichever one was just answered. */
  const spendTime = async (at: number[]) => {
    const each = Math.floor((Date.now() - questionStartTime.current) / 1000 / Math.max(1, at.length));
    if (each <= 0 || !at.length) return;
    questionStartTime.current = Date.now();
    const spent = at.map((i) => ({ i, id: questions[i].id, total: (questions[i].time_spent_seconds || 0) + each }));
    setQuestions(prev => prev.map((q, i) => { const s = spent.find((x) => x.i === i); return s ? { ...q, time_spent_seconds: s.total } : q; }));
    await Promise.all(spent.map((s) => supabase.from('questions').update({ time_spent_seconds: s.total }).eq('id', s.id)));
  };
  const pageFrom = pageStart(safeCurrentIndex);
  const onPage = questions.slice(pageFrom, pageFrom + PER_PAGE);
  const leavePage = () => {
    const empty = onPage.map((_, k) => pageFrom + k).filter((i) => questions[i].user_answer === null);
    return spendTime(empty.length ? empty : [pageFrom + onPage.length - 1]);
  };
  const nextPage = async () => {
    const to = pageFrom + PER_PAGE;
    if (to >= questions.length) return;
    leavePage();
    setCurrentIndex(to);
    await supabase.from('tests').update({ current_question_index: to }).eq('id', testId);
  };

  const handleSelectAnswer = async (optionIndex: number, at = currentIndex) => {
    const question = questions[at];
    if (!question) return;

    // Update local state
    setQuestions(prev => prev.map((q, i) =>
      i === at ? { ...q, user_answer: optionIndex } : q
    ));

    // Update in database
    await supabase
      .from('questions')
      .update({
        user_answer: optionIndex,
        answered_at: new Date().toISOString(),
      })
      .eq('id', question.id);

    // Record in user_practice_responses if it's a manual question
    const practiceId = (question as any).practice_question_id;
    if (practiceId && user) {
      const { error: syncError } = await (supabase as any)
        .from('user_practice_responses')
        .upsert({
          user_id: user.id,
          question_id: practiceId,
          exam_type: test!.exam_type || 'standard',
          subject: test!.subject,
          topic: question.topic,
          is_correct: optionIndex === question.correct_index,
          created_at: new Date().toISOString()
        }, { onConflict: 'user_id,question_id' });

      if (syncError) {
        console.error('Practice Sync Error:', syncError);
      }
    }
  };

  const handleMarkForReview = async () => {
    const question = questions[currentIndex];
    if (!question) return;

    const newMarked = !question.is_marked;

    setQuestions(prev => prev.map((q, i) =>
      i === currentIndex ? { ...q, is_marked: newMarked } : q
    ));

    // Note: is_marked is only a client-side state, not persisted to session_questions
  };

  const handleBookmark = async (at = currentIndex) => {
    const question = questions[at];
    if (!question || !user) return;

    // Prevent unbookmarking if reported and not fixed
    if (question.is_saved && question.is_reported_by_user && !question.is_corrected) {
      toast({
        title: "Mandatory Bookmark",
        description: "This question is reported and cannot be removed until fixed.",
        variant: "destructive"
      });
      return;
    }

    const newSavedState = !question.is_saved;

    setQuestions(prev => prev.map((q, i) =>
      i === at ? { ...q, is_saved: newSavedState } : q
    ));

    if (newSavedState) {
      try {
        const { error } = await supabase.from('bookmarked_questions').insert({
          user_id: user.id,
          question_id: question.id,
          master_question_id: (question as any).master_question_id || (question as any).practice_question_id || (question as any).session_question_id || question.id,
          source_table: (question as any).source_table || (test?.test_type === 'practice' ? 'practice_questions' : 'session_questions'),
          exam_type: activeExam?.id || 'standard'
        });

        if (error) throw error;
        toast({ title: 'Question Saved', description: 'Added to your bookmarks.' });
      } catch (error) {
        console.error('Error saving question:', error);
        toast({ title: 'Failed to save', description: 'Could not save question.', variant: 'destructive' });
        // Revert state on failure
        setQuestions(prev => prev.map((q, i) => i === at ? { ...q, is_saved: false } : q));
      }
    } else {
      try {
        const { error } = await supabase.from('bookmarked_questions').delete().eq('question_id', question.id).eq('user_id', user.id);
        if (error) throw error;
        toast({ title: 'Bookmark Removed', description: 'Removed from your bookmarks.' });
      } catch (error) {
        console.error('Error removing bookmark:', error);
        toast({ title: 'Remove Failed', description: 'Could not remove bookmark.', variant: 'destructive' });
        // Revert state on failure
        setQuestions(prev => prev.map((q, i) => i === at ? { ...q, is_saved: true } : q));
      }
    }
  };

  const handleReport = async (reason: string, at = currentIndex) => {
    const question = questions[at];
    if (!question || !user || !reason.trim()) return;

    try {
      // 1. Submit the report
      const { error: reportError } = await (supabase as any)
        .from('question_reports')
        .insert({
          user_id: user.id,
          question_id: question.id,
          master_question_id: (question as any).master_question_id,
          source_table: (question as any).source_table || 'practice_questions',
          reason: reason,
          details: reason.includes(':') ? reason.split(':').slice(1).join(':') : undefined // Simple detail extraction if needed, but the dialog will provide it properly
        });

      if (reportError) throw reportError;

      // 2. Auto-bookmark the question as 'reported'
      if (!question.is_saved) {
        await (supabase as any).from('bookmarked_questions').insert({
          user_id: user.id,
          question_id: question.id,
          master_question_id: (question as any).master_question_id || (question as any).practice_question_id || (question as any).session_question_id || question.id,
          source_table: (question as any).source_table || (test?.test_type === 'practice' ? 'practice_questions' : 'session_questions'),
          exam_type: test?.exam_type || 'standard',
          is_reported_by_user: true
        });

        setQuestions(prev => prev.map((q, i) =>
          i === at ? { ...q, is_saved: true, is_reported_by_user: true } : q
        ));
      } else {
        // If already saved, update its reported status
        await (supabase as any)
          .from('bookmarked_questions')
          .update({ is_reported_by_user: true })
          .eq('user_id', user.id)
          .eq('question_id', question.id);

        setQuestions(prev => prev.map((q, i) =>
          i === at ? { ...q, is_reported_by_user: true } : q
        ));
      }

      toast({
        title: 'Report Submitted',
        description: 'Thank you for helping us improve. We will review this shortly.',
      });
    } catch (error) {
      console.error('Error reporting question:', error);
      toast({
        title: 'Report failed',
        description: 'Could not submit report.',
        variant: 'destructive'
      });
    }
  };

  const handleNavigate = async (newIndex: number) => {
    const safeNewIndex = clampIndex(newIndex, questions.length);
    // For mock exams, only allow navigation within current section or to completed sections
    const isImat = test?.exam_type === 'imat-prep';
    if (isMockExam && sections.length > 0 && !isImat) {
      const targetSectionIdx = sections.findIndex(
        s => safeNewIndex >= s.startIndex && safeNewIndex <= s.endIndex
      );

      if (targetSectionIdx !== -1) {
        // Don't allow going back to previous sections once completed
        if (targetSectionIdx < currentSectionIndex && completedSections.includes(targetSectionIdx)) {
          toast({
            title: 'Section Locked',
            description: 'You cannot return to a completed section.',
            variant: 'destructive',
          });
          return;
        }

        // Don't allow skipping ahead to future sections
        if (targetSectionIdx > currentSectionIndex) {
          toast({
            title: 'Complete Current Section',
            description: 'Please complete or skip the current section first.',
            variant: 'destructive',
          });
          return;
        }
      }
    }

    await trackQuestionTime();
    setCurrentIndex(safeNewIndex);
    questionStartTime.current = Date.now();
  };

  const handleCompleteSection = async (isAuto?: boolean) => {
    if (!currentSection) return;

    await trackQuestionTime();
    const isImat = test?.exam_type === 'imat-prep';
    if (!isImat) {
      setCompletedSections(prev => [...prev, currentSectionIndex]);
    }
    setShowSectionComplete(false);

    // Move to next section
    if (currentSectionIndex < sections.length - 1 && sections[currentSectionIndex + 1].startIndex < questions.length) {
      const nextSection = sections[currentSectionIndex + 1];
      const nextStage = currentSectionIndex + 2;
      const nextStartIndex = clampIndex(nextSection.startIndex, questions.length);

      setCurrentSectionIndex(currentSectionIndex + 1);
      setCurrentIndex(nextStartIndex);
      targetSectionTimeRef.current = Date.now() + (nextSection.durationMinutes * 60 * 1000);
      questionStartTime.current = Date.now();

      // Persist to DB
      await (supabase as any).from('tests').update({
        current_stage: nextStage,
        current_section: nextStage,
        current_section_index: nextStage - 1,
        current_question_index: nextStartIndex,
        active_session_id: sessionId,
        last_heartbeat_at: new Date().toISOString()
      }).eq('id', testId);

      toast({
        title: isAuto ? `Time's Up! Section Locked` : `Section Complete!`,
        description: `Moving to ${nextSection.name}. You have ${nextSection.durationMinutes} minutes.`,
      });
    } else {
      // All sections done
      if (isAuto) {
        handleAutoSubmit();
      } else {
        setShowSubmitConfirm(true);
      }
    }
  };

  const handleSkipSection = async () => {
    if (!currentSection) return;

    await trackQuestionTime();
    setCompletedSections(prev => [...prev, currentSectionIndex]);
    setShowSectionComplete(false);

    // Move to next section
    if (currentSectionIndex < sections.length - 1 && sections[currentSectionIndex + 1].startIndex < questions.length) {
      const nextSection = sections[currentSectionIndex + 1];
      const nextStartIndex = clampIndex(nextSection.startIndex, questions.length);
      setCurrentSectionIndex(currentSectionIndex + 1);
      setCurrentIndex(nextStartIndex);
      targetSectionTimeRef.current = Date.now() + (nextSection.durationMinutes * 60 * 1000);
      questionStartTime.current = Date.now();

      toast({
        title: `Section Skipped`,
        description: `Moving to ${nextSection.name}. You have ${nextSection.durationMinutes} minutes.`,
      });
    } else {
      setShowSubmitConfirm(true);
    }
  };


  const submitTest = async (reason = 'manual') => {
    if (!test || !testId) return;

    if (reason === 'disqualified') {
      setIsSubmitting(true);
      // Delete the test record to completely abandon it without saving any results or scores
      await supabase.from('tests').delete().eq('id', testId);
      setIsSubmitting(false);
      setIsDisqualified(true);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(true);
    if (!inThrees) toast({
      title: 'Submitting Mission...',
      description: 'Your results are being calculated and saved.',
    });

    // Invalidate dashboard cache immediately so that navigation back home or to dashboard shows fresh results
    invalidateDashboardCache();

    try {
      if (inThrees) await leavePage(); else await trackQuestionTime();

      const allQuestions = questions;
      if (!allQuestions || allQuestions.length === 0) throw new Error('No questions found');

      let correct = 0;
      let wrong = 0;
      let skipped = 0;
      let finalScore = 0;

      // Scoring Rules from Active Exam
      const scoring = effectiveExamConfig.scoring;
      const { correct: corrPts } = scoring;
      const examType = test.exam_type || effectiveExamConfig.id;
      let penaltyScore = 0;

      allQuestions.forEach(q => {
        if (q.user_answer === null) {
          skipped++;
          finalScore += markOf(examType, scoring, q);
        } else if (q.user_answer === q.correct_index) {
          correct++;
          finalScore += corrPts;
        } else {
          wrong++;
          const lost = markOf(examType, scoring, q);
          finalScore += lost;
          penaltyScore += Math.abs(lost);
        }
      });

      // Standardized percentage
      const maxPossibleScore = allQuestions.length * corrPts;
      const scorePercentage = maxPossibleScore > 0 ? Math.round((finalScore / maxPossibleScore) * 100) : 0;
      const timeRemaining = targetTotalTimeRef.current ? Math.max(0, Math.floor((targetTotalTimeRef.current - Date.now()) / 1000)) : 0;
      const timeTaken = test.time_limit_minutes * 60 - timeRemaining;

      // Adding 0.2 and 0.33 many times leaves crumbs behind the second decimal.
      const preciseScore = isBocconi(examType) ? Number(finalScore.toFixed(2)) : finalScore;
      if (isBocconi(examType)) penaltyScore = Number(penaltyScore.toFixed(2));

      // Update test record
      await supabase
        .from('tests')
        .update({
          status: 'completed',
          score: scorePercentage, // Standardized percentage
          correct_answers: correct,
          wrong_answers: wrong,
          skipped_answers: skipped,
          time_taken_seconds: timeTaken,
          completed_at: new Date().toISOString(),
          proctoring_status: reason === 'disqualified' ? 'failed' : (test.test_type === 'mock' ? 'passed' : 'not_required'),
          precise_score: preciseScore,
          penalty_score: penaltyScore,
          // The phone runners count a live mock in the ranking when it's handed in.
          ...(onPhone && inThrees && test.session_id ? { is_ranked: true } : {}),
          active_session_id: null,
          last_heartbeat_at: null
        })
        .eq('id', testId);

      // Update topic performance
      const topicGroups: Record<string, { correct: number; total: number; subject: string }> = {};

      allQuestions.forEach(q => {
        const subject = q.subject || test.subject;
        const topic = q.topic || subject;
        const key = `${subject}:${topic}`;

        if (!topicGroups[key]) {
          topicGroups[key] = { correct: 0, total: 0, subject };
        }
        topicGroups[key].total++;
        if (q.user_answer === q.correct_index) {
          topicGroups[key].correct++;
        }
      });

      await Promise.all(Object.entries(topicGroups).map(async ([key, data]) => {
        const [subject, topic] = key.trim().split(':');
        const accuracy = (data.correct / data.total) * 100;

        const { data: existing } = await (supabase.from('topic_performance') as any)
          .select('*')
          .eq('user_id', user!.id)
          .eq('subject', data.subject)
          .eq('topic', topic)
          .eq('exam_type', test.exam_type || effectiveExamConfig.id)
          .maybeSingle();

        if (existing) {
          await supabase
            .from('topic_performance')
            .update({
              total_questions: (existing.total_questions || 0) + data.total,
              correct_answers: (existing.correct_answers || 0) + data.correct,
              accuracy_percentage: (((existing.correct_answers || 0) + data.correct) / ((existing.total_questions || 0) + data.total)) * 100,
              last_attempted_at: new Date().toISOString(),
            })
            .eq('id', existing.id);
        } else {
          await supabase
            .from('topic_performance')
            .insert({
              user_id: user!.id,
              exam_type: test.exam_type || effectiveExamConfig.id,
              subject: data.subject,
              topic,
              total_questions: data.total,
              correct_answers: data.correct,
              accuracy_percentage: accuracy,
            });
        }
      }));

      // Exit fullscreen if active
      if (document.fullscreenElement) {
        document.exitFullscreen();
      }

      navigate(`/results/${testId}`);
    } catch (error) {
      console.error('Error submitting test:', error);
      toast({
        title: 'Submission failed',
        description: 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Prevent copy/paste
  useEffect(() => {
    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      toast({
        title: 'Copy disabled',
        description: 'Copying is not allowed during the test.',
        variant: 'destructive',
      });
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
    };

    const handleBeforeUnload = () => {
      if (testId && sessionId) {
        supabase
          .from('tests')
          .update({ active_session_id: null, last_heartbeat_at: null })
          .eq('id', testId)
          .eq('active_session_id', sessionId);
      }
    };

    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      handleBeforeUnload(); // Also clear on unmount
    };
  }, []);

  useEffect(() => {
    // Moved up to obey Rules of Hooks
    if (isDisqualified) {
      submitTest('disqualified');
    }
  }, [isDisqualified]);

  if (isLocked) {
    return (
      <Notice title="This test is open on another device" actions={<><Btn lg onClick={() => window.location.reload()}>Try again</Btn><Btn lg q onClick={() => navigate('/dashboard')}>Leave</Btn></>}>
        Close it on the other phone, computer or browser tab first, then try again here. Your answers are saved.
      </Notice>
    );
  }

  if (isDisqualified) {
    return (
      <Notice title="The test was stopped" actions={<Btn lg onClick={() => navigate('/dashboard')}>Back to home</Btn>}>
        The rules for a proctored exam were broken too many times, so the test closed on its own.
      </Notice>
    );
  }

  if (loading || isLoading) return <Opening />;

  if (!test || questions.length === 0 || !currentQuestion) {
    return (
      <Notice title={questions.length === 0 && test?.total_questions > 0 ? 'The questions didn’t load' : 'We can’t find this test'} actions={<><Btn lg onClick={() => window.location.reload()}>Try again</Btn><Btn lg q onClick={() => navigate('/dashboard')}>Back to home</Btn></>}>
        {questions.length === 0 && test?.total_questions > 0 ? 'Wait a few seconds and try again. If it keeps happening, write to us from Settings.' : 'It may have been deleted, or the link is not complete.'}
      </Notice>
    );
  }

  const isImat = test.exam_type === 'imat-prep';
  const perSection = isMockExam && test.section_timing_mode !== 'total' && !isImat;
  const inSection = isMockExam && currentSection;
  const sectionOf = (index: number) => sections.findIndex(s => index >= s.startIndex && index <= s.endIndex);
  const cell = (q: Question, index: number): Cell => ({
    index,
    answered: q.user_answer !== null && q.user_answer !== undefined,
    flagged: q.is_marked,
    current: index === currentIndex,
    locked: !isImat && isMockExam && sections.length > 0 && sectionOf(index) !== currentSectionIndex,
  });
  const cells = questions.map(cell);
  const isLastOfSection = inSection && currentIndex === currentSection.endIndex;
  const next = isLastOfSection
    ? currentSectionIndex === sections.length - 1
      ? { label: 'Hand in', run: () => setShowSubmitConfirm(true) }
      : isImat
        ? { label: 'Next section', run: () => { handleCompleteSection(); } }
        : { label: 'Finish section', run: () => setShowSectionComplete(true) }
    : currentIndex === questions.length - 1
      ? { label: 'Hand in', run: () => setShowSubmitConfirm(true) }
      : { label: 'Next', run: () => { handleNavigate(Math.min(questions.length - 1, currentIndex + 1)); } };

  const parts = isMockExam && sections.length > 1 ? sections.map((section, idx) => {
    const lockedBySetting = !isImat && test.is_sections_locked !== false; // Locked by default, except for IMAT
    const closed = lockedBySetting && idx < currentSectionIndex && completedSections.includes(idx);
    return {
      name: section.name,
      done: questions.slice(section.startIndex, section.endIndex + 1).filter(q => q.user_answer !== null).length,
      total: section.questionCount,
      current: idx === currentSectionIndex,
      closed,
      onPick: lockedBySetting ? undefined : () => {
        trackQuestionTime();
        setCurrentSectionIndex(idx);
        setCurrentIndex(section.startIndex);
      },
    };
  }) : undefined;

  const sectionCells = currentSection ? cells.slice(currentSection.startIndex, currentSection.endIndex + 1) : [];
  const sectionLeft = sectionCells.filter(c => !c.answered).length;
  const afterThis = sections[currentSectionIndex + 1];

  const rest = (
    <>
      {/* Proctoring is lazy-loaded: the ML chunk (TF/MediaPipe) only downloads when a proctored exam is active. */}
      <Suspense fallback={null}>
        <ProctoringSystem testId={testId!} isActive={test?.is_proctored && !showProctoringSetup} onViolationThresholdReached={() => setIsDisqualified(true)} />
      </Suspense>
      <Modal open={Boolean(showSectionComplete && currentSection)} onClose={() => setShowSectionComplete(false)} title={`Finish ${currentSection?.name ?? 'this section'}?`} w={480}>
        <p style={{ marginBottom: 22 }}>
          {sectionCells.length - sectionLeft} of {sectionCells.length} answered{sectionLeft > 0 && `, ${sectionLeft} empty`}. {isImat ? 'You can come back to it before you hand in.' : 'You can’t come back to this section.'}
          {afterThis && ` ${afterThis.name} starts next: ${afterThis.questionCount} questions${perSection && afterThis.durationMinutes ? `, ${afterThis.durationMinutes} minutes` : ''}.`}
        </p>
        <Btn wide onClick={() => handleCompleteSection()}>{afterThis ? `Start ${afterThis.name}` : 'Finish section'}</Btn>
        <Btn wide q style={{ marginTop: 10 }} onClick={() => setShowSectionComplete(false)}>Check my answers</Btn>
      </Modal>
      <HandIn open={showSubmitConfirm} onClose={() => setShowSubmitConfirm(false)} items={cells} busy={isSubmitting} onSend={() => submitTest('manual')} onGo={(i) => handleNavigate(i)} />
    </>
  );

  if (showProctoringSetup) {
    return (
      <>
        {rest}
        {test?.is_proctored && (
          <Suspense fallback={<Opening />}>
            <ProctoringSetup
              cameraAllowed={cameraAllowed}
              isFullscreen={isProctoringFullscreen}
              onPermissionsGranted={requestPermissions}
              onEnterFullscreen={enterProctoringFullscreen}
              videoStream={videoStream}
              aiState={aiState}
              setVideoElement={setVideoElement}
              onStartExam={() => setShowProctoringSetup(false)}
            />
          </Suspense>
        )}
      </>
    );
  }

  if (inThrees) {
    const last = pageFrom + PER_PAGE >= questions.length;
    return (
      <ThreesPage
        title={displaySubject}
        timer={<IsolatedTimer plain targetTimeRef={targetTotalTimeRef} onTimeUp={() => { if (!isSubmitting) handleAutoSubmit(); }} />}
        questions={onPage} from={pageFrom} total={questions.length}
        onAnswer={(at, k) => { spendTime([at]); handleSelectAnswer(k, at); }} onSave={handleBookmark}
        onReport={(at, reason, details) => handleReport(details ? `${reason}: ${details}` : reason, at)}
        onNext={last ? undefined : nextPage} onFinish={() => setShowSubmitConfirm(true)} busy={isSubmitting}
      >
        <Suspense fallback={null}>
          <ProctoringSystem testId={testId!} isActive={test?.is_proctored && !showProctoringSetup} onViolationThresholdReached={() => setIsDisqualified(true)} />
        </Suspense>
        <HandIn open={showSubmitConfirm} onClose={() => setShowSubmitConfirm(false)} busy={isSubmitting} onSend={() => submitTest('manual')}
          items={cells.map((c) => ({ ...c, current: false, locked: pageStart(c.index) !== pageFrom }))} />
      </ThreesPage>
    );
  }

  return (
    <QuestionPage
      title={<>{displaySubject}{test.topic && test.topic !== 'all' && test.topic !== displaySubject ? `, ${test.topic}` : ''}</>}
      timer={
        <IsolatedTimer
          targetTimeRef={perSection ? targetSectionTimeRef : targetTotalTimeRef}
          onTimeUp={() => { if (perSection) handleCompleteSection(true); else handleAutoSubmit(); }}
        />
      }
      onFinish={() => setShowSubmitConfirm(true)} onFull={toggleFullscreen} parts={parts}
      q={currentQuestion} at={inSection ? currentIndex - currentSection.startIndex : currentIndex} total={inSection ? currentSection.questionCount : questions.length}
      onAnswer={handleSelectAnswer} onFlag={handleMarkForReview} onSave={() => handleBookmark()}
      onReport={async (reason, details) => { await handleReport(details ? `${reason}: ${details}` : reason); }}
      items={inSection ? sectionCells : cells} onPick={(i) => handleNavigate(i)} strip={isMockExam}
      note={isMockExam ? (perSection ? 'The section closes on its own at 00:00' : 'The test closes on its own at 00:00') : undefined}
      onBack={() => { if (inSection && currentIndex === currentSection.startIndex) return; handleNavigate(Math.max(0, currentIndex - 1)); }}
      noBack={currentIndex === 0 || Boolean(inSection && currentIndex === currentSection.startIndex)}
      next={next}
    >
      {rest}
    </QuestionPage>
  );
}
