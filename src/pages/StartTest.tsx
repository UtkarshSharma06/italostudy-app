import { isBocconi, mixQuestions, mockMinutes } from '@/lib/bocconi';
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Brain,
  ArrowLeft,
  PlayCircle,
  BookOpen,
  Clock,
  Target,
  ChevronDown,
  Zap,
  ShieldCheck,
  Check,
  Shield,
  Server,
  Lock,
  Crown,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';
import { useExam } from '@/context/ExamContext';
import { usePlanAccess, invalidatePlanCache } from '@/hooks/usePlanAccess';
import Layout from '@/components/Layout';
import { PracticeSetup } from '@/desk/practice';
import { Opening } from '@/desk/test';
import { isDesk } from '@/desk/on';
import { UpgradeModal } from '@/components/UpgradeModal';
import { useActiveTest } from '@/hooks/useActiveTest';
import { ToastAction } from '@/components/ui/toast';
import { readDashboardCache, invalidateDashboardCache } from '@/hooks/useDashboardPrefetch';

const DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
  { value: 'mixed', label: 'Mixed' },
];

export default function StartTest() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { activeExam, allExams } = useExam();
  const [searchParams] = useSearchParams();
  const { hasReachedSubjectLimit, hasReachedMockLimit, getRemainingQuestions, isExplorer, openPricingModal } = usePlanAccess();
  const { activeTest } = useActiveTest();

  const [subject, setSubject] = useState(searchParams.get('subject') || 'Mathematics');
  const [topic, setTopic] = useState(searchParams.get('topic') || '');
  const [availableTopics, setAvailableTopics] = useState<{ name: string; count: number }[]>([]);
  const [isLoadingTopics, setIsLoadingTopics] = useState(false);
  const [difficulty, setDifficulty] = useState('medium');
  const [questionCount, setQuestionCount] = useState(Number(searchParams.get('count')) || 10);
  const [timeLimit, setTimeLimit] = useState(30);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [bankExhausted, setBankExhausted] = useState(false);
  const [isRefilling, setIsRefilling] = useState(false);

  // Fetch unique topics for the selected subject
  useEffect(() => {
    const fetchTopics = async () => {
      if (!activeExam || !subject) return;
      setIsLoadingTopics(true);

      try {
        let allData: any[] = [];
        let from = 0;
        let to = 999;
        let hasMore = true;

        while (hasMore) {
          const { data, error } = await (supabase as any)
            .from('practice_questions')
            .select('topic')
            .eq('exam_type', activeExam.id)
            .eq('subject', subject)
            .range(from, to);

          if (error) {
            console.error('Error fetching topics:', error);
            break;
          }

          if (data && data.length > 0) {
            allData = [...allData, ...data];
            if (data.length < 1000) {
              hasMore = false;
            } else {
              from += 1000;
              to += 1000;
            }
          } else {
            hasMore = false;
          }
        }

        const counts: Record<string, number> = {};
        allData.forEach((q: any) => {
          if (q.topic) {
            counts[q.topic] = (counts[q.topic] || 0) + 1;
          }
        });

        // ── Syllabus Guard ────────────────────────────────────────────────
        // Only show topics that are currently listed in the exam's syllabus
        // for this subject. This prevents orphaned topics (from chapters
        // deleted in the Exam Model) from appearing here even though their
        // questions still exist in the practice_questions table.
        // Fallback: if no syllabus is configured for this subject, show all.
        const syllabusTopicNames: string[] =
          (activeExam.syllabus?.[subject] as any[] | undefined)?.map(
            (t: any) => t.name as string
          ) ?? [];

        const sortedTopics = Object.entries(counts)
          .filter(([name]) =>
            syllabusTopicNames.length === 0 || syllabusTopicNames.includes(name)
          )
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count);

        setAvailableTopics(sortedTopics);
        // Only reset topic if current topic is not in the new list and not 'all'
        if (topic !== 'all' && !counts[topic]) {
          setTopic('all');
        }
      } catch (err) {
        console.error('Error fetching topics:', err);
      } finally {
        setIsLoadingTopics(false);
      }
    };

    fetchTopics();
  }, [subject, activeExam?.id]);

  // Reset bank exhausted state when user changes subject/topic/difficulty
  useEffect(() => {
    setBankExhausted(false);
  }, [subject, topic, difficulty]);

  // Auto-start for Mock Simulation or Direct "Consult" Missions
  useEffect(() => {
    const mode = searchParams.get('mode');
    const fullExam = searchParams.get('full_exam') === 'true';
    const autoLaunch = searchParams.get('auto') === 'true';

    // For full exams (mock), allow auto-start for both authenticated and guest users
    // For regular practice, wait for authenticated user
    if (!loading && activeExam) {
      if (activeTest) {
        const examConfig = allExams[activeTest.exam_type];
        const isSectioned = !!(examConfig && examConfig.sections && examConfig.sections.length > 1);

        toast({
          title: "Active Mission Found",
          description: `You must complete ${activeTest.subject} before starting another.`,
          variant: "destructive",
          action: (
            <ToastAction
              altText="Resume Test"
              onClick={() => navigate(`/test/${activeTest.id}`)}
            >
              Resume
            </ToastAction>
          ),
        });
        navigate('/dashboard');
        return;
      }

      if (fullExam) {
        handleStartTest(true);
      } else if (user && autoLaunch) {
        // Regular practice requires authentication
        handleStartTest(false);
      }
    }
  }, [loading, searchParams]); // Removed user dependency to allow guest auto-start

  const handleStartTest = async (isFullMock = false) => {
    const sessionId = searchParams.get('session_id');
    const isPracticeMode = searchParams.get('practice_mode') === 'true';
    let sessionDuration: number | null = null;
    let sessionRules: { is_sections_locked?: boolean | null; section_timing_mode?: string | null } | null = null;
    const finalCount = questionCount;

    // For mock tests, check if we should allow guest access
    const isGuestAllowed = isFullMock;

    if (!user && !isGuestAllowed) {
      toast({
        title: 'Authentication Required',
        description: 'Please log in to access this feature.',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }

    // Only check limits for authenticated users
    if (user) {
      if (isFullMock && hasReachedMockLimit()) {
        setIsUpgradeModalOpen(true);
        return;
      } else if (!isFullMock && hasReachedSubjectLimit(subject)) {
        setIsUpgradeModalOpen(true);
        return;
      }
    }

    setIsGenerating(true);

    try {
      if (!activeExam) throw new Error("No active exam selected");
      const genericMockSubjects = ['all subjects', 'mathematics', 'international mock', 'mock simulation', 'practice quest', 'official simulation'];
      let finalSubject = subject;
      
      // If mock mode and subject is generic/missing, use exam-specific mock name as default
      if (isFullMock && (!subject || genericMockSubjects.includes(subject.toLowerCase()))) {
        finalSubject = `${activeExam?.name} Mock Test`;
      }
      
      console.log("[StartTest] Initial finalSubject:", finalSubject, "isFullMock:", isFullMock, "sessionId:", sessionId);

      // If we have a sessionId, fetch the real session title for the test record
      if (isFullMock && sessionId) {
        try {
          console.log("[StartTest] Fetching session title for sessionId:", sessionId);
          const { data: sessionData, error: sessionFetchError } = await supabase
            .from('mock_sessions')
            .select('title, duration, is_sections_locked, section_timing_mode')
            .eq('id', sessionId)
            .maybeSingle();
            
          if (sessionFetchError) {
            console.error("[StartTest] Error fetching session title:", sessionFetchError);
          } else if (sessionData) {
            if (sessionData.title) {
              console.log("[StartTest] Found session title:", sessionData.title);
              finalSubject = sessionData.title;
            }
            if (sessionData.duration) {
               console.log("[StartTest] Found session duration:", sessionData.duration);
               sessionDuration = sessionData.duration;
            }
            sessionRules = sessionData;
          } else {
            console.warn("[StartTest] No session found for ID:", sessionId);
          }
        } catch (e) {
          console.error("[StartTest] Exception fetching session title:", e);
        }
      }
      
      console.log("[StartTest] Final resolved subject for DB:", finalSubject);

      let questions: any[] = [];

      // 0. Fetch solved question IDs to avoid repeats (only for authenticated users)
      const solvedIds: string[] = [];
      if (user) {
        const { data: solvedData } = await (supabase as any)
          .from('user_practice_responses')
          .select('question_id')
          .eq('user_id', user.id);
        solvedIds.push(...(solvedData?.map((r: any) => r.question_id) || []));
      }

      // 1. Fetch from Manual Practice Bank or Session Questions
      if (isFullMock) {
        // Check if this is a session-based mock (has session_id)
        if (sessionId) {
          // Fetch questions from session_questions table (Admin-defined)
          const { data: sessionQuestions, error: sessionError } = await (supabase as any)
            .from('session_questions')
            .select('*')
            .eq('session_id', sessionId)
            .order('order_index');

          if (sessionError) throw sessionError;

          if (!sessionQuestions || sessionQuestions.length === 0) {
            throw new Error(`No questions uploaded for this mock session. Please upload questions from Admin Panel > Sessions tab before students can take this exam.`);
          }

          // VALIDATION: Ensure Manual Sequencing
          // If any question lacks a valid order_index (should be 1-based usually), it means it wasn't sequenced properly.
          // Since Admin panel now guarantees order_index on save, we just verify uniqueness and existence.
          const hasInvalidSequence = sessionQuestions.some((q: any) => q.order_index === null || q.order_index === undefined);
          const distinctOrders = new Set(sessionQuestions.map((q: any) => q.order_index)).size;

          if (hasInvalidSequence || distinctOrders !== sessionQuestions.length) {
            console.error("Sequence Error:", sessionQuestions.map((q: any) => q.order_index));
            throw new Error("⚠️ SECURITY: This Mock Test has not been manually sequenced. \n\nAdministrator action required: Please go to Admin Panel > Sessions > Manual Entry and click 'Finalize & Sync' to establish a secure sequence.");
          }

          console.log('Session Questions Fetched:', sessionQuestions.map(q => ({
            id: q.id,
            order: q.order_index,
            media: q.media,
            text: q.question_text.substring(0, 20)
          })));
          // Define normalization helper
          const normalize = (s: string) => s?.toLowerCase().trim() || '';

          const resolveSectionName = (name: string) => {
            if (!name || !activeExam) return name || 'General';
            const lowerName = name.toLowerCase().trim();

            // 1. Direct match with official sections
            const sectionMatch = activeExam.sections.find(s => s.name.toLowerCase() === lowerName);
            if (sectionMatch) return sectionMatch.name;

            // 2. Keyword-based heuristics (STRICT mapping to official names)
            if (/reading|comprehension/i.test(lowerName)) {
              const readingSection = activeExam.sections.find(s => /reading|comprehension/i.test(s.name));
              if (readingSection) return readingSection.name;
            }
            if (/math|number|algebra|function|exponen|logarithm|calculus|geometry|statistic/i.test(lowerName)) {
              const mathSection = activeExam.sections.find(s => /math/i.test(s.name));
              return mathSection ? mathSection.name : 'Mathematics';
            }
            if (/reasoning|text|data|problem|logic/i.test(lowerName)) {
              const reasoningSection = activeExam.sections.find(s => /reasoning|logic/i.test(s.name));
              return reasoningSection ? reasoningSection.name : 'Reasoning on texts and data';
            }
            if (/bio|cell|plant|ecology|animal|physiology|molecul|inheritance/i.test(lowerName)) {
              const bioSection = activeExam.sections.find(s => /biology/i.test(s.name));
              return bioSection ? bioSection.name : 'Biology';
            }
            if (/chem|element|reaction|periodic|nomenclature|stoichiometry|acid|base|redox|organic/i.test(lowerName)) {
              const chemSection = activeExam.sections.find(s => /chemistry/i.test(s.name));
              return chemSection ? chemSection.name : 'Chemistry';
            }
            if (/physic|measurement|kinematic|dynamic|fluid|thermo|electro|magnet/i.test(lowerName)) {
              const physSection = activeExam.sections.find(s => /physic|magnet/i.test(s.name));
              return physSection ? physSection.name : 'Physics';
            }

            // 3. Syllabus deep lookup
            for (const [sectionName, topics] of Object.entries(activeExam.syllabus)) {
              const topicList = topics as any[];
              if (topicList.some(t => t.name.toLowerCase() === lowerName)) {
                const officialSec = activeExam.sections.find(s => s.name === sectionName);
                return officialSec ? officialSec.name : sectionName;
              }
            }

            return name;
          };

          // STRICT SORTING: Group by Official Section Index first, then by order_index
          const getSectionIndex = (name: string) => {
            const resolved = resolveSectionName(name);
            return activeExam?.sections.findIndex(s => s.name === resolved) ?? 999;
          };

          const sortedSessionQuestions = [...sessionQuestions].sort((a, b) => {
            const secA = getSectionIndex(a.section_name);
            const secB = getSectionIndex(b.section_name);
            if (secA !== secB) return secA - secB;

            const orderDiff = (a.order_index || 0) - (b.order_index || 0);
            if (orderDiff !== 0) return orderDiff;
            return a.id.localeCompare(b.id);
          });

          // Map sorted questions to valid format
          questions = sortedSessionQuestions.map(q => ({
            question_text: q.question_text,
            options: q.options,
            correctIndex: q.correct_index,
            explanation: q.explanation,
            difficulty: 'mixed',
            topic: q.topic || q.section_name,
            subject: resolveSectionName(q.section_name),
            session_question_id: q.id,
            passage: q.passage,
            media: q.media,
            section_name: resolveSectionName(q.section_name), // Preserve section name for debugging
            order_index: q.order_index // Pass manual order for debugging
          }));
          if (isBocconi(activeExam?.id)) questions = mixQuestions(questions, sessionId);
        } else {
          // Assembling Full Mock from Manual Bank (for practice mode without session)
          for (const section of activeExam.sections) {
            let query = (supabase as any)
              .from('practice_questions')
              .select('*')
              .eq('exam_type', activeExam?.id)
              .eq('subject', section.name);

            let sectionQuestions = [];
            if (solvedIds.length > 0) {
              const DB_LIMIT = 500;
              const dbSafeIds = solvedIds.slice(0, DB_LIMIT);
              const clientFilterIds = new Set(solvedIds.slice(DB_LIMIT));

              // We fetch slightly more than needed to account for client-side filtering
              const fetchLimit = section.questionCount + 50;
              query = query.not('id', 'in', `(${dbSafeIds.join(',')})`);
              const { data, error: sectionError } = await query.limit(fetchLimit);
              if (sectionError) throw sectionError;

              sectionQuestions = (data || []).filter((q: any) => !clientFilterIds.has(q.id)).slice(0, section.questionCount);
            } else {
              const { data, error: sectionError } = await query.limit(section.questionCount);
              if (sectionError) throw sectionError;
              sectionQuestions = data || [];
            }

            if (!sectionQuestions || sectionQuestions.length < section.questionCount) {
              throw new Error(`Insufficient manual questions for section: ${section.name}. Need ${section.questionCount}, found ${sectionQuestions?.length || 0}.`);
            }

            questions = [...questions, ...sectionQuestions.map(q => ({
              question_text: q.question_text,
              options: q.options,
              correctIndex: q.correct_index,
              explanation: q.explanation,
              difficulty: q.difficulty,
              topic: q.topic,
              practice_question_id: q.id,
              passage: q.passage,
              media: q.media,
              ...(isBocconi(activeExam?.id) ? { subject: section.name, section_name: section.name } : {})
            }))];
          }
          if (isBocconi(activeExam?.id)) questions = mixQuestions(questions, String(Date.now()));
        }
      } else {
        // Fetching from Manual Practice Bank
        // Order by created_at DESC so newest admin-added questions are fetched first
        let query = (supabase as any)
          .from('practice_questions')
          .select('*')
          .eq('exam_type', activeExam.id)
          .eq('subject', subject)
          .order('created_at', { ascending: false });

        if (difficulty !== 'mixed' && difficulty !== 'all') {
          query = query.eq('difficulty', difficulty);
        }

        if (topic && topic !== 'all') {
          query = query.eq('topic', topic);
        }

        let filteredManualQuestions = [];
        if (solvedIds.length > 0) {
          const DB_LIMIT = 500;
          const dbSafeIds = solvedIds.slice(0, DB_LIMIT);
          const clientFilterIds = new Set(solvedIds.slice(DB_LIMIT));

          query = query.not('id', 'in', `(${dbSafeIds.join(',')})`);
          const { data: manualQuestions, error: manualError } = await query;
          if (manualError) throw manualError;

          filteredManualQuestions = (manualQuestions || []).filter((q: any) => !clientFilterIds.has(q.id));
        } else {
          const { data: manualQuestions, error: manualError } = await query;
          if (manualError) throw manualError;
          filteredManualQuestions = manualQuestions || [];
        }

        const manualQuestions = filteredManualQuestions;

        if (!manualQuestions || manualQuestions.length < finalCount) {
          throw new Error(`Insufficient questions in the manual bank. Need ${finalCount}, found ${manualQuestions?.length || 0}. Update the bank in Admin.`);
        }

        // 2. Pick the newest N questions (already sorted newest-first by the DB query)
        // This guarantees newly added admin questions always appear in the test first.
        let finalPool = manualQuestions.slice(0, finalCount);

        // 3. Shuffle the selected pool so question order feels varied to the user
        finalPool = finalPool.sort(() => Math.random() - 0.5);

        // Build question objects
        questions = finalPool.map((q: any) => ({
          question_text: q.question_text,
          options: q.options,
          correctIndex: q.correct_index,
          explanation: q.explanation,
          difficulty: q.difficulty,
          topic: q.topic,
          practice_question_id: q.id,
          passage: q.passage,
          media: q.media,
          diagram: q.diagram
        }));
      }

      if (!questions || questions.length === 0) throw new Error('No questions available in the manual bank.');

      // Determine if test should be ranked
      // Ranked only if: authenticated user + live session (not practice mode)
      let isRanked = false;
      let sessionData: any = null;
      if (user && sessionId && !isPracticeMode) {
        // Check if session is currently live
        const { data } = await (supabase as any)
          .from('mock_sessions')
          .select('start_time, end_time')
          .eq('id', sessionId)
          .single();
        
        sessionData = data;

        if (sessionData) {
          const now = new Date();
          const startTime = new Date(sessionData.start_time);
            const endTime = new Date(sessionData.end_time);
          isRanked = now >= startTime && now <= endTime;
        }
      }

      // Capture proctored flag from URL
      let isProctored = searchParams.get('proctored') === 'true';

      // FORCE: Live Mock Sessions must always be proctored (Desktop Only)
      const isMobile = window.innerWidth <= 768;
      const isMockMode = isFullMock || searchParams.get('mode') === 'mock' || searchParams.get('type') === 'mock';
      if (isMockMode && sessionId && isRanked && !isMobile) {
        console.log("[StartTest] Enforcing proctored mode for live ranked simulation.");
        isProctored = true;
      }

      // Calculate final time limit
      // 1. If session-based mock, try to find the duration from local fetch or exam config
      let finalTime = timeLimit;
      if (isFullMock) {
        // Preference: 1. Session duration, 2. Sum of sections
        finalTime = mockMinutes(activeExam, activeExam?.id, questions.length, sessionDuration) || activeExam.sections.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
      }

      // Create test record - support both authenticated and guest users
      const testInsert: any = {
        subject: finalSubject,
        topic: topic && topic !== 'all' ? topic : null,
        difficulty: isFullMock ? 'mixed' : (difficulty === 'all' ? 'mixed' : difficulty),
        total_questions: questions.length,
        time_limit_minutes: finalTime,
        status: 'in_progress',
        exam_type: activeExam?.id,
        test_type: isMockMode ? 'mock' : 'practice',
        is_mock: isFullMock || isMockMode,
        is_ranked: isRanked,
        session_id: sessionId || null,
        is_proctored: isProctored,
        is_sections_locked: (activeExam?.id === 'imat-prep') ? false : (sessionRules?.is_sections_locked ?? true),
        section_timing_mode: (activeExam?.id === 'imat-prep') ? 'total' : isBocconi(activeExam?.id) ? 'total' : (sessionRules?.section_timing_mode ?? 'section')
      };

      // Only add user_id if user is authenticated
      if (user) {
        testInsert.user_id = user.id;
      }

      const { data: test, error: testError } = await supabase
        .from('tests')
        .insert(testInsert)
        .select()
        .single();

      if (testError) {
        console.error('Supabase Test Insert Error:', testError);
        throw testError;
      }

      // Create mock_exam_submission record if this is a mock test AND user is authenticated
      if (isFullMock && user) {
        console.log('Creating mock_exam_submission:', {
          isFullMock,
          userId: user.id,
          sessionId: sessionId || null
        });

        const { data: submissionData, error: mockSubmissionError } = await supabase
          .from('mock_exam_submissions')
          .insert({
            user_id: user.id,
            session_id: sessionId || null,
            status: 'completed', // Mark as completed immediately since this is practice mode
            started_at: new Date().toISOString(),
            completed_at: new Date().toISOString()
          })
          .select();

        if (mockSubmissionError) {
          console.error('Error creating mock submission:', mockSubmissionError);
          // Don't block the test, just log the error
        } else {
          console.log('Mock submission created successfully:', submissionData);
        }
      } else {
        console.log('Skipping mock submission creation:', { isFullMock, hasUser: !!user });
      }

      // Insert questions
      const questionsToInsert = questions.map((q: any, index: number) => ({
        test_id: test.id,
        question_number: index + 1, // STRICT sequence from sorted array
        question_text: q.question_text,
        options: q.options,
        correct_index: q.correctIndex,
        explanation: q.explanation,
        difficulty: q.difficulty,
        subject: q.subject || finalSubject,
        topic: q.topic || (topic !== 'all' ? topic : null) || finalSubject,
        section_name: q.section_name || null,
        practice_question_id: q.practice_question_id || null,
        master_question_id: q.master_question_id || q.practice_question_id || q.session_question_id || q.id,
        source_table: q.source_table || (q.practice_question_id ? 'practice_questions' : 'session_questions'),
        passage: q.passage,
        media: q.media, // Critical: Carry over the image/table data
        diagram: q.diagram
      }));

      const { error: questionsError } = await supabase
        .from('questions')
        .insert(questionsToInsert);

      if (questionsError) {
        console.error('Supabase Questions Insert Error:', questionsError);
        throw questionsError;
      }

      // Pre-sync practice responses to immediately consume limit and mark questions as seen
      if (user && !isMockMode) {
        const practiceResponsesToInsert = questions.map((q: any) => ({
          user_id: user.id,
          question_id: q.practice_question_id || q.id,
          exam_type: activeExam.id,
          subject: q.subject || finalSubject,
          topic: q.topic || (topic !== 'all' ? topic : null) || finalSubject,
          is_correct: false,
          created_at: new Date().toISOString()
        }));

        const { error: syncError } = await supabase
          .from('user_practice_responses')
          .upsert(practiceResponsesToInsert, { onConflict: 'user_id,question_id' });
          
        if (syncError) {
          console.error('Error pre-syncing practice responses:', syncError);
        } else {
          // Immediately invalidate the cache so returning to /practice shows updated limit
          invalidatePlanCache();
        }
      }

      if (!isDesk()) toast({
        title: isFullMock ? (isRanked ? 'Live Simulation Started!' : 'Practice Simulation Started!') : 'Practice Ready!',
        description: `Preparing ${questions.length} refined questions. ${!user ? 'Login to track your progress!' : 'Good luck!'}`,
      });

      // RESPONSIVE ROUTING: Use sectioned runner for Mobile Mocks
      if (isMobile && isFullMock) {
        navigate(`/mobile/sectioned-test/${test.id}`);
      } else {
        navigate(`/test/${test.id}`);
      }

      // Invalidate dashboard cache so that "Resume Test" button appears/updates
      invalidateDashboardCache();

    } catch (error: any) {
      console.error('Error starting test:', error);
      const isExhausted = error?.message?.includes('Insufficient questions');
      if (isExhausted) {
        setBankExhausted(true);
      }
      toast({
        title: isExhausted ? 'Question Bank Exhausted' : 'Mission Interface Error',
        description: isExhausted
          ? `You've solved all available questions for this subject${topic && topic !== 'all' ? ` / ${topic}` : ''} on ${difficulty} difficulty. Refill below to practice again!`
          : (error?.message || error?.details || 'Please verify database connection and schema.'),
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefill = async (wrongOnly: boolean) => {
    if (!user || !activeExam) return;
    setIsRefilling(true);
    try {
      let query = (supabase as any)
        .from('user_practice_responses')
        .delete()
        .eq('user_id', user.id)
        .eq('exam_type', activeExam.id)
        .eq('subject', subject);
      if (topic && topic !== 'all') query = query.eq('topic', topic);
      if (wrongOnly) query = query.eq('is_correct', false);
      const { error } = await query;
      if (error) throw error;
      invalidatePlanCache(); // ← reset the 15-question limit counter
      setBankExhausted(false);
      toast({
        title: '\u2705 Questions Refilled!',
        description: wrongOnly
          ? `Wrong & skipped answers for ${subject}${topic && topic !== 'all' ? ` / ${topic}` : ''} are back in your practice pool.`
          : `All questions for ${subject}${topic && topic !== 'all' ? ` / ${topic}` : ''} have been reset. You can start practicing again!`,
      });
    } catch (e: any) {
      toast({ title: 'Refill failed', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setIsRefilling(false);
    }
  };

  if (loading || isGenerating) return <Opening>{searchParams.get('mode') === 'mock' ? 'Opening your mock' : isGenerating ? 'Choosing your questions' : 'One moment'}</Opening>;

  const labels = activeExam?.scoring?.difficulty_labels;
  const mark = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
  const scoring = activeExam?.scoring;
  return (
    <Layout>
      <PracticeSetup
        sections={(activeExam?.sections || []).map((s) => s.name)} subject={subject} setSubject={setSubject}
        topics={availableTopics} topicsLoading={isLoadingTopics} topic={topic} setTopic={setTopic}
        count={questionCount} setCount={setQuestionCount} limit={isExplorer ? getRemainingQuestions(subject) : null}
        minutes={timeLimit} setMinutes={setTimeLimit}
        levels={DIFFICULTIES.map((d) => ({ value: d.value, label: (d.value !== 'mixed' && labels?.[d.value as 'easy' | 'medium' | 'hard']) || d.label })).map((l) => ({ ...l, label: l.label.replace(/cent-s/i, 'CEnT-S') }))} level={difficulty} setLevel={setDifficulty}
        marking={scoring ? [scoring.correct, scoring.incorrect, scoring.skipped ?? 0].map(mark).join(', ') : undefined}
        off={isGenerating || !subject || bankExhausted} onStart={() => handleStartTest(false)} onBack={() => navigate(-1)} upgrade={openPricingModal}
        used={bankExhausted ? { busy: isRefilling, refill: handleRefill } : null}
      />
      <UpgradeModal isOpen={isUpgradeModalOpen} onClose={() => setIsUpgradeModalOpen(false)} feature="Unlimited Practice Questions" />
    </Layout>
  );
}
