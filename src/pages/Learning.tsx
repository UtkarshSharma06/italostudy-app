import { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { useAuth } from '@/lib/auth';
import { useExam } from '@/context/ExamContext';
import { useToast } from '@/hooks/use-toast';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { UpgradeModal } from '@/components/UpgradeModal';
import { invalidateDashboardCache } from '@/hooks/useDashboardPrefetch';
import { LearnLesson, LearnPick, LearnQuiz, LearnUnit } from '@/desk/lessons';

type View = 'selection' | 'dashboard' | 'video' | 'quiz';
type SelectionLevel = 'exam' | 'course';

export default function Learning() {
    const { toast } = useToast();
    const navigate = useNavigate();
    const [view, setView] = useState<View>('selection');
    const [selectionLevel, setSelectionLevel] = useState<SelectionLevel>('exam');

    // Data States
    const [exams, setExams] = useState<any[]>([]);
    const [courses, setCourses] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]); // Sidebar
    const [topics, setTopics] = useState<any[]>([]); // Dashboard Main

    // Selection States
    const [selectedExam, setSelectedExam] = useState<any>(null);
    const [selectedCourse, setSelectedCourse] = useState<any>(null);
    const [selectedUnit, setSelectedUnit] = useState<any>(null);
    const [selectedTopic, setSelectedTopic] = useState<any>(null);
    const [selectedVideo, setSelectedVideo] = useState<any>(null);
    const [comments, setComments] = useState<any[]>([]);
    const [newComment, setNewComment] = useState('');
    const [replyTo, setReplyTo] = useState<any>(null);
    const [userProgress, setUserProgress] = useState<Set<string>>(new Set());

    // Quiz States
    const [quizQuestions, setQuizQuestions] = useState<any[]>([]);
    const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
    const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
    const [showQuizResult, setShowQuizResult] = useState(false);
    const [quizParent, setQuizParent] = useState<any>(null);
    const { user } = useAuth();

    const [isLoading, setIsLoading] = useState(true);
    const [quizAvailability, setQuizAvailability] = useState<{
        topics: Record<string, boolean>;
        units: Record<string, boolean>;
        subunits: Record<string, boolean>;
    }>({ topics: {}, units: {}, subunits: {} });
    const [quizCompletion, setQuizCompletion] = useState<{
        topics: Record<string, boolean>;
        units: Record<string, boolean>;
        subunits: Record<string, boolean>;
    }>({ topics: {}, units: {}, subunits: {} });
    const [quizLevel, setQuizLevel] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const { activeExam } = useExam();
    const location = useLocation();
    const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
    const { isExplorer } = usePlanAccess();

    // --- SEARCH LOGIC ---
    const filteredTopics = useMemo(() => {
        if (searchQuery.trim() === '') return topics;

        return topics.map(topic => {
            const matchedSubunits = topic.subunits.map((sub: any) => {
                const matchedContent = sub.content.filter((c: any) =>
                    c.title.toLowerCase().includes(searchQuery.toLowerCase())
                );
                return { ...sub, content: matchedContent };
            }).filter((sub: any) => sub.content.length > 0 || sub.name.toLowerCase().includes(searchQuery.toLowerCase()));

            const matchedDirect = (topic.directContent || []).filter((c: any) =>
                c.title.toLowerCase().includes(searchQuery.toLowerCase())
            );

            return { ...topic, subunits: matchedSubunits, directContent: matchedDirect };
        }).filter(topic =>
            topic.subunits.length > 0 ||
            topic.directContent.length > 0 ||
            topic.name.toLowerCase().includes(searchQuery.toLowerCase())
        );
    }, [topics, searchQuery]);

    // Capture restore intent immediately — before history state is cleared
    const restoreIntent = useState<{ courseId: string; contentId: string } | null>(() => {
        if (location.state?.continueLearning && location.state?.courseId && location.state?.contentId) {
            return { courseId: location.state.courseId, contentId: location.state.contentId };
        }
        return null;
    })[0];

    // Restoration State (for Continue Learning)
    useEffect(() => {
        if (restoreIntent) {
            // Clear history state to prevent loop on refresh
            window.history.replaceState({}, document.title);
            restoreSession(restoreIntent.courseId, restoreIntent.contentId);
        }
    }, [restoreIntent]);

    useEffect(() => {
        fetchExams();
        // Re-check availability when returning to the tab
        const handleFocus = () => {
            if (selectedUnit && view === 'dashboard') {
                fetchUnitDashboard(selectedUnit);
            }
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [activeExam?.id]);

    // Keep in sync if activeExam changes
    useEffect(() => {
        if (exams.length > 0 && activeExam) {
            const brand = activeExam.id.split('-')[0].toLowerCase();
            const matched = exams.find((e: any) =>
                e.name.toLowerCase().includes(brand) ||
                (e.description && e.description.toLowerCase().includes(brand))
            );
            if (matched && matched.id !== selectedExam?.id) {
                handleExamSelect(matched);
            }
        }
    }, [activeExam?.id, exams]);

    if (isLoading && location.state?.continueLearning) {
        return <Layout isLoading>{null}</Layout>;
    }

    async function restoreSession(courseId: string, contentId: string) {
        setIsLoading(true);
        try {
            await fetchProgress();
            // 1. Fetch Course details
            const { data: course } = await (supabase as any)
                .from('learning_courses')
                .select('*')
                .eq('id', courseId)
                .single();

            if (!course) throw new Error('Course not found');
            setSelectedCourse(course);

            // 2. Fetch all Topics for this Course (for sidebar navigation)
            const { data: topicData } = await (supabase as any)
                .from('learning_topics')
                .select('*')
                .eq('course_id', courseId)
                .order('created_at');

            const activeTopics = (topicData || []).filter((t: any) => t.is_active !== false);
            setUnits(activeTopics);

            // 3. Resolve which Topic contains this Content
            // We need to find the topic_id so we can load the specific dashboard
            let targetTopicId = null;

            const { data: content } = await (supabase as any)
                .from('learning_content')
                .select('*')
                .eq('id', contentId)
                .single();

            if (content) {
                if (content.topic_id) {
                    targetTopicId = content.topic_id;
                } else if (content.unit_id) {
                    const { data: unit } = await (supabase as any).from('learning_units').select('topic_id').eq('id', content.unit_id).single();
                    if (unit) targetTopicId = unit.topic_id;
                } else if (content.subunit_id) {
                    const { data: subunit } = await (supabase as any).from('learning_subunits').select('unit_id').eq('id', content.subunit_id).single();
                    if (subunit) {
                        const { data: unit } = await (supabase as any).from('learning_units').select('topic_id').eq('id', subunit.unit_id).single();
                        if (unit) targetTopicId = unit.topic_id;
                    }
                }
            }

            // 4. Load the Unit Dashboard for this Topic
            if (targetTopicId) {
                const targetTopic = activeTopics.find((t: any) => t.id === targetTopicId);
                if (targetTopic) {
                    // This function correctly populates 'topics' (which are actually units/lessons)
                    // We await it so state is ready before we switch view
                    await fetchUnitDashboard(targetTopic);

                    // 5. Select the Video
                    setSelectedVideo(content);
                    // We need to set the parent structure for breadcrumbs if possible, 
                    // but fetchUnitDashboard mainly sets the 'topics' state which the sidebar uses.

                    fetchComments(content.id);
                    setView('video');
                    setSelectionLevel('course');
                }
            } else {
                // Fallback if we can't find the topic (orphan content?)
                // Just load the first topic
                if (activeTopics.length > 0) {
                    await fetchUnitDashboard(activeTopics[0]);
                }
                setSelectedVideo(content || { title: 'Unknown Content' });
                setView('video');
            }

        } catch (error) {
            console.error("Restoration Failed:", error);
            toast({ title: 'Error', description: 'Failed to restore session.', variant: 'destructive' });
            setView('selection'); // Fallback to safe state
        } finally {
            setIsLoading(false);
        }
    };

    async function saveProgress(contentId: string) {
        if (!user) return;
        const { error } = await (supabase as any)
            .from('learning_progress')
            .upsert({
                user_id: user.id,
                content_id: contentId,
                is_completed: true,
                last_accessed_at: new Date().toISOString()
            }, { onConflict: 'user_id,content_id' });

        if (!error) {
            // Invalidate dashboard cache so that "Resume Lecture" button updates
            invalidateDashboardCache();
            setUserProgress(prev => {
                const next = new Set(prev);
                next.add(contentId);
                return next;
            });
        } else {
            console.error('Failed to save progress:', error);
        }
    };

    async function fetchProgress() {
        if (!user) return;
        const { data } = await supabase
            .from('learning_progress')
            .select('content_id')
            .eq('user_id', user.id)
            .eq('is_completed', true);

        if (data) {
            setUserProgress(new Set(data.map((p: any) => p.content_id)));
        }
    }

    async function saveQuizProgress(parentId: string, level: string, score: number, total: number) {
        if (!user) return;

        let field = '';
        if (level === 'topic') field = 'topic_id';
        else if (level === 'unit') field = 'unit_id';
        else if (level === 'subunit') field = 'subunit_id';

        const payload = {
            user_id: user.id,
            [field]: parentId,
            score,
            total_questions: total,
            completed_at: new Date().toISOString()
        };

        const { error } = await (supabase as any)
            .from('learning_quiz_progress')
            .upsert(payload, { onConflict: `user_id,${field}` });

        if (!error) {
            invalidateDashboardCache();
        } else {
            console.error('Failed to save quiz progress:', error);
        }

        // Refresh local state for immediate feedback
        setQuizCompletion(prev => ({
            ...prev,
            [level === 'topic' ? 'topics' : level === 'unit' ? 'units' : 'subunits']: {
                ...prev[level === 'topic' ? 'topics' : level === 'unit' ? 'units' : 'subunits'],
                [parentId]: true
            }
        }));
    }

    async function fetchExams() {
        setIsLoading(true);
        const { data, error } = await (supabase as any).from('learning_exams').select('*');
        if (error) {
            toast({ title: 'System Error', description: 'Failed to initialize knowledge archive.', variant: 'destructive' });
        } else {
            const fetchedExams = data || [];
            setExams(fetchedExams);

            // Auto-sync with activeExam if not already selected
            if (activeExam?.id && fetchedExams.length > 0) {
                const brand = activeExam.id.split('-')[0].toLowerCase();
                const matched = fetchedExams.find((e: any) =>
                    e.name.toLowerCase().includes(brand) ||
                    (e.description && e.description.toLowerCase().includes(brand))
                );
                if (matched) {
                    await handleExamSelect(matched);
                }
            }
        }
        // Only set loading false if we didn't match (otherwise handleExamSelect/handleCourseSelect controls flow)
        if (!activeExam) {
            setIsLoading(false);
        }
    };



    async function handleExamSelect(exam: any) {
        setIsLoading(true);
        setSelectedExam(exam);
        const { data, error } = await (supabase as any)
            .from('learning_courses')
            .select('*')
            .eq('exam_id', exam.id);

        if (error) {
            console.error('Fetch Courses Error:', error);
            toast({ title: 'Error', description: `Failed to load courses: ${error.message}`, variant: 'destructive' });
        } else {
            // Robust filtering: show if not explicitly inactive
            const activeCourses = (data || []).filter((c: any) => c.is_active !== false);
            setCourses(activeCourses);

            setSelectionLevel('course');
            setIsLoading(false);
        }
    };

    async function handleCourseSelect(course: any) {
        setIsLoading(true);
        setSelectedCourse(course);
        const { data: topicData, error: topicError } = await (supabase as any)
            .from('learning_topics')
            .select('*')
            .eq('course_id', course.id);

        if (topicError) {
            toast({ title: 'Error', description: 'Failed to load units.', variant: 'destructive' });
        } else {
            const activeTopics = (topicData || []).filter((t: any) => t.is_active !== false);
            setUnits(activeTopics);
            setView('dashboard');
            if (activeTopics.length > 0) {
                await fetchUnitDashboard(activeTopics[0]);
            }
            await fetchProgress();
        }
        setIsLoading(false);
    };

    async function fetchUnitDashboard(topic: any, index?: number) {
        if (isExplorer && index !== undefined && index > 0) {
            setIsUpgradeModalOpen(true);
            return;
        }
        setIsLoading(true);
        setSelectedUnit(topic);

        try {
            // OPTIMIZED: Bulk fetch all levels to avoid N+1 waterfalls
            const [
                { data: unitData, error: unitError },
                { data: subunitData, error: subunitError }
            ] = await Promise.all([
                (supabase as any).from('learning_units').select('*').eq('topic_id', topic.id),
                (supabase as any).from('learning_subunits').select('*, learning_units!inner(topic_id)').eq('learning_units.topic_id', topic.id)
            ]);

            // Re-fetch subunits more reliably if the inner join is complex for the environment
            const { data: reliableSubunits } = await (supabase as any)
                .from('learning_subunits')
                .select('*')
                .in('unit_id', (unitData || []).map((u: any) => u.id));

            // Fetch ALL relevant content for this topic scope in one go
            const { data: allContent } = await (supabase as any)
                .from('learning_content')
                .select('*')
                .or(`subunit_id.in.(${(reliableSubunits || []).map((s: any) => s.id).join(',') || 'NULL'})`);

            if (unitError) throw unitError;

            const units_list = (unitData || []).filter((u: any) => u.is_active !== false);
            const subunits_list = (reliableSubunits || []).filter((s: any) => s.is_active !== false);
            const content_list = (allContent || []).filter((c: any) => c.is_active !== false);

            const richLessons = units_list.map((unit: any) => {
                const nestedSubunits = subunits_list
                    .filter((s: any) => s.unit_id === unit.id)
                    .map((sub: any) => ({
                        ...sub,
                        content: content_list
                            .filter((c: any) => c.subunit_id === sub.id)
                            .sort((a: any, b: any) => (a.order_index || 0) - (b.order_index || 0))
                    }));

                const unitDirectContent: any[] = []; // Unit-direct content not supported by current schema without unit_id column

                return {
                    ...unit,
                    subunits: nestedSubunits,
                    directContent: unitDirectContent
                };
            });

            const finalStructure = [...richLessons];
            const activeTopicContent: any[] = []; // Topic-direct content not supported by current schema without topic_id column

            if (activeTopicContent.length > 0) {
                finalStructure.unshift({
                    id: 'topic-direct',
                    name: 'Overview & Fundamentals',
                    description: 'Introductory sessions for this topic.',
                    subunits: [],
                    directContent: activeTopicContent
                });
            }

            setTopics(finalStructure);

            // Fetch Quiz Availability
            const allSubunitIds = richLessons.flatMap(u => (u.subunits || []).map((s: any) => s.id)).filter(Boolean);
            const allUnitIds = richLessons.map(u => u.id).filter(id => id && id !== 'topic-direct');

            let query = (supabase as any).from('learning_quiz_questions').select('topic_id, unit_id, subunit_id');
            const filters = [`topic_id.eq.${topic.id}`];
            if (allUnitIds.length > 0) filters.push(`unit_id.in.(${allUnitIds.join(',')})`);
            if (allSubunitIds.length > 0) filters.push(`subunit_id.in.(${allSubunitIds.join(',')})`);

            const { data: counts } = await query.or(filters.join(','));

            const availability = {
                topics: {} as Record<string, boolean>,
                units: {} as Record<string, boolean>,
                subunits: {} as Record<string, boolean>
            };

            (counts || []).forEach((q: any) => {
                if (q.topic_id) availability.topics[q.topic_id] = true;
                if (q.unit_id) availability.units[q.unit_id] = true;
                if (q.subunit_id) availability.subunits[q.subunit_id] = true;
            });
            setQuizAvailability(availability);

            if (user) {
                const { data: progress } = await (supabase as any)
                    .from('learning_quiz_progress')
                    .select('topic_id, unit_id, subunit_id')
                    .eq('user_id', user.id);

                const completion = {
                    topics: {} as Record<string, boolean>,
                    units: {} as Record<string, boolean>,
                    subunits: {} as Record<string, boolean>
                };

                (progress || []).forEach((p: any) => {
                    if (p.topic_id) completion.topics[p.topic_id] = true;
                    if (p.unit_id) completion.units[p.unit_id] = true;
                    if (p.subunit_id) completion.subunits[p.subunit_id] = true;
                });
                setQuizCompletion(completion);
            }
        } catch (err) {
            console.error("Dashboard Load Error:", err);
            toast({ title: 'Error', description: 'Failed to load dashboard content.', variant: 'destructive' });
        } finally {
            setIsLoading(false);
        }
    }

    function handleVideoSelect(video: any, parent: any) {
        setIsLoading(true);
        setSelectedVideo(video);

        // Find the "topic" (lesson group) this belongs to
        const foundTopic = (parent?.name === 'Direct')
            ? topics.find(t => t.id === 'topic-direct')
            : topics.find(t =>
                t.id === parent?.id ||
                t.subunits?.some((s: any) => s.id === parent?.id)
            );
        setSelectedTopic(foundTopic);

        fetchComments(video.id);
        saveProgress(video.id);
        setView('video');
        setIsLoading(false);
    };

    async function fetchComments(contentId: string) {
        // We join with profiles to get display names
        // profiles(display_name) is the join syntax for Supabase
        const { data, error } = await (supabase as any)
            .from('learning_comments')
            .select('*, profiles(id, display_name, avatar_url)')
            .eq('content_id', contentId)
            .order('created_at', { ascending: true });

        if (!error) {
            setComments(data || []);
        } else {
            console.error('Fetch Comments Error:', error);
        }
    };

    const handlePostComment = async () => {
        if (!newComment.trim() || !user) return;

        const payload: any = {
            content_id: selectedVideo.id,
            user_id: user.id,
            comment_text: newComment.trim()
        };

        if (replyTo) {
            payload.parent_id = replyTo.id;
        }

        const { data, error } = await (supabase as any)
            .from('learning_comments')
            .insert(payload)
            .select('*, profiles(id, display_name, avatar_url)')
            .single();

        if (error) {
            console.error('Post Comment Error:', error);
            toast({ title: 'Error', description: 'Failed to post comment. (Ensure threads migration is applied)', variant: 'destructive' });
        } else {
            setComments([...comments, data]);
            setNewComment('');
            setReplyTo(null);
            toast({ title: 'Success', description: replyTo ? 'Reply posted.' : 'Comment posted.' });
        }
    };

    const startQuiz = async (parentId: string, level: string, parentData: any) => {
        setIsLoading(true);
        let field = '';
        if (level === 'topic') field = 'topic_id';
        else if (level === 'unit') field = 'unit_id';
        else if (level === 'subunit') field = 'subunit_id';

        const { data, error } = await (supabase as any)
            .from('learning_quiz_questions')
            .select('*')
            .eq(field, parentId)
            .order('order_index');

        if (error) {
            toast({
                title: 'System Error',
                description: 'Failed to fetch the knowledge check.',
                variant: 'destructive'
            });
            setIsLoading(false);
            return;
        }

        setQuizQuestions(data || []);
        setQuizParent(parentData);
        setQuizLevel(level);
        setCurrentQuizIndex(0);
        setQuizAnswers([]);
        setShowQuizResult(false);
        setView('quiz');
        setIsLoading(false);
    };

    const handleQuizAnswer = (index: number) => {
        const newAnswers = [...quizAnswers];
        newAnswers[currentQuizIndex] = index;
        setQuizAnswers(newAnswers);

        if (currentQuizIndex < quizQuestions.length - 1) {
            setTimeout(() => setCurrentQuizIndex(prev => prev + 1), 300);
        } else {
            // Calculate score and save progress
            const finalScore = newAnswers.reduce((acc, ans, i) => acc + (ans === quizQuestions[i].correct_index ? 1 : 0), 0);
            if (quizParent && quizLevel) {
                saveQuizProgress(quizParent.id, quizLevel, finalScore, quizQuestions.length);
            }
            setShowQuizResult(true);
        }
    };

    const handleDeleteComment = async (commentId: string) => {
        const { error } = await (supabase as any)
            .from('learning_comments')
            .delete()
            .eq('id', commentId);

        if (error) {
            toast({ title: 'Error', description: 'Failed to delete comment.', variant: 'destructive' });
        } else {
            setComments(comments.filter(c => c.id !== commentId));
            toast({ title: 'Success', description: 'Comment removed.' });
        }
    };

    const handleNextUnit = () => {
        if (!selectedUnit) return;
        const currentIndex = units.findIndex(u => u.id === selectedUnit.id);
        const nextUnit = units[currentIndex + 1];
        if (nextUnit) {
            fetchUnitDashboard(nextUnit, currentIndex + 1);
        }
    };

    const resetToCourse = () => {
        setView('selection');
        setSelectionLevel('course');
    };

    const handleReport = async (questionId: string, reason: string = 'Inaccurate Information') => {
        if (!user) return;
        try {
            const { error: reportError } = await (supabase as any)
                .from('question_reports')
                .insert({
                    user_id: user.id,
                    question_id: questionId,
                    master_question_id: questionId,
                    reason: reason,
                    source_table: 'learning_quiz_questions'
                });

            if (reportError) throw reportError;

            toast({
                title: 'Report Submitted',
                description: 'Thank you for your feedback. We will review this question.',
            });
        } catch (error) {
            console.error('Error reporting question:', error);
            toast({
                title: 'Report Failed',
                description: 'Could not submit report.',
                variant: 'destructive'
            });
        }
    };

    const upgrade = <UpgradeModal isOpen={isUpgradeModalOpen} onClose={() => setIsUpgradeModalOpen(false)} feature="Full Learning Academy" />;

    if (view === 'selection') {
        return (
            <Layout isLoading={isLoading}>
                {selectionLevel === 'exam'
                    ? <LearnPick title="Lessons" items={exams} onPick={handleExamSelect} />
                    : <LearnPick title={selectedExam ? `${selectedExam.name} lessons` : 'Lessons'} items={courses} onPick={handleCourseSelect} />}
                {upgrade}
            </Layout>
        );
    }

    if (view === 'dashboard') {
        return (
            <Layout isLoading={isLoading}>
                <LearnUnit course={selectedCourse?.name} units={units} unit={selectedUnit} locked={(i) => isExplorer && i > 0} onUnit={fetchUnitDashboard} onBack={resetToCourse} onNext={handleNextUnit}
                    parts={filteredTopics} query={searchQuery} setQuery={setSearchQuery} seen={userProgress} has={quizAvailability} passed={quizCompletion} onQuiz={startQuiz} onOpen={handleVideoSelect} />
                {upgrade}
            </Layout>
        );
    }

    if (view === 'video') {
        const lessons = topics.flatMap(t => [
            ...(t.directContent || []).map((c: any) => ({ ...c, subunit: { name: 'Direct' } })),
            ...(t.subunits || []).flatMap((s: any) => (s.content || []).map((c: any) => ({ ...c, subunit: s }))),
        ]);
        const open = (v: any) => handleVideoSelect(v, v.subunit);
        return (
            <Layout isLoading={isLoading}>
                <LearnLesson unit={selectedUnit?.name || 'All lessons'} lesson={selectedVideo} all={lessons} seen={userProgress} onPick={open} onBack={() => setView('dashboard')} next={lessons[lessons.findIndex(v => v.id === selectedVideo.id) + 1]}
                    comments={comments} me={user?.id} text={newComment} setText={setNewComment} replyTo={replyTo} setReplyTo={setReplyTo} onSend={handlePostComment} onDelete={handleDeleteComment} />
            </Layout>
        );
    }

    return (
        <LearnQuiz name={quizParent?.name} questions={quizQuestions} at={currentQuizIndex} answers={quizAnswers} over={showQuizResult} onAnswer={handleQuizAnswer} onLeave={() => setView('dashboard')} onReport={handleReport}
            onAgain={() => { setQuizAnswers([]); setShowQuizResult(false); setCurrentQuizIndex(0); }} />
    );
}
