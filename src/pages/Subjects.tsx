import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Layout from '@/components/Layout';
import { Subjects as DeskSubjects } from '@/desk/learn';
import { Loading as DeskLoading } from '@/desk/kit';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useExam } from '@/context/ExamContext';
import { ChevronRight, Sparkles, BookOpen, X, Info, HelpCircle } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { SubjectsGridSkeleton } from '@/components/SkeletonLoader';
import { SubjectIcon, getSubjectColorClass } from '@/components/ui/SubjectIcon';

interface SubjectStats {
    subject: string;
    description: string;
    total_questions: number;
    solved_count: number;
    accuracy: number;
    icon: string;
    color: string;
    studyGuide: string;
}

export default function Subjects() {
    const { user } = useAuth();
    const { activeExam } = useExam();
    const navigate = useNavigate();
    const [stats, setStats] = useState<SubjectStats[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedSubject, setSelectedSubject] = useState<SubjectStats | null>(null);

    useEffect(() => {
        if (user && activeExam) {
            fetchSubjectStats();
        }
    }, [user, activeExam?.id]);

    const fetchSubjectStats = async () => {
        if (!activeExam?.id) return;
        try {
            // 1. Fetch Practice Responses (General)
            const { data: practiceResponses } = await (supabase as any)
                .from('user_practice_responses')
                .select('subject, is_correct, question_id')
                .eq('user_id', user!.id)
                .eq('exam_type', activeExam.id);

            // 2. Fetch specialized IELTS submissions if needed
            let specializedData: any = {};
            if (activeExam?.id === 'ielts-academic') {
                const [reading, listening, writing] = await Promise.all([
                    (supabase as any).from('reading_submissions').select('id, score, reading_test_id').eq('user_id', user!.id),
                    (supabase as any).from('listening_submissions').select('id, score, listening_test_id').eq('user_id', user!.id),
                    (supabase as any).from('writing_submissions').select('id, status').eq('candidate_id', user!.id)
                ]);
                specializedData = {
                    'Academic Reading': reading.data || [],
                    'Listening': listening.data || [],
                    'Academic Writing': writing.data || []
                };
            }

            const subjectStats: SubjectStats[] = await Promise.all((activeExam?.sections || []).map(async (section: any) => {
                let realTotalQuestions = 0;
                let solvedCount = 0;
                let correctCount = 0;

                // A. Calculate Total Questions (Denominator)
                if (activeExam?.id === 'ielts-academic') {
                    if (section.name === 'Academic Reading') {
                        const { count } = await (supabase as any).from('reading_tests').select('*', { count: 'exact', head: true }).eq('is_mock_only', false);
                        realTotalQuestions = count || 0;
                    } else if (section.name === 'Listening') {
                        const { count } = await (supabase as any).from('listening_tests').select('*', { count: 'exact', head: true }).eq('is_mock_only', false);
                        realTotalQuestions = count || 0;
                    } else if (section.name === 'Academic Writing') {
                        const { count } = await (supabase as any).from('writing_tasks').select('*', { count: 'exact', head: true }).eq('is_mock_only', false);
                        realTotalQuestions = count || 0;
                    } else {
                        const { count } = await (supabase as any).from('practice_questions').select('*', { count: 'exact', head: true }).eq('subject', section.name).eq('exam_type', activeExam.id);
                        realTotalQuestions = count || 0;
                    }
                } else {
                    const { count } = await (supabase as any).from('practice_questions').select('*', { count: 'exact', head: true }).eq('subject', section.name).eq('exam_type', activeExam.id);
                    realTotalQuestions = count || 0;
                }

                // B. Calculate Solved/Accuracy (Numerator)
                let attempts: any[] = [];
                let specializedSubmissions: any[] = [];

                if (activeExam.id === 'ielts-academic' && specializedData[section.name]) {
                    // IELTS Specialized Sections
                    specializedSubmissions = specializedData[section.name];
                    solvedCount = specializedSubmissions.length;

                    if (section.name === 'Academic Writing') {
                        correctCount = specializedSubmissions.length;
                    } else {
                        const totalScore = specializedSubmissions.reduce((acc: number, curr: any) => acc + (curr.score || 0), 0);
                        correctCount = totalScore;
                    }
                } else {
                    // Standard Practice Questions
                    attempts = practiceResponses?.filter((r: any) => r.subject === section.name) || [];
                    const uniqueSolved = new Set(attempts.map((a: any) => a.question_id));
                    solvedCount = uniqueSolved.size;
                    correctCount = attempts.filter((a: any) => a.is_correct).length;
                }

                // Calculate Accuracy Percentage
                let accuracy = 0;
                if (activeExam.id === 'ielts-academic' && specializedData[section.name]) {
                    if (solvedCount > 0) {
                        if (section.name === 'Academic Writing') accuracy = 100;
                        else accuracy = Math.round(correctCount / solvedCount);
                    }
                } else {
                    if (attempts.length > 0) {
                        accuracy = Math.round((correctCount / attempts.length) * 100);
                    }
                }

                return {
                    subject: section.name,
                    description: getSubjectDescription(section.name),
                    solved_count: solvedCount,
                    total_questions: realTotalQuestions || section.questionCount * 10,
                    accuracy: accuracy,
                    icon: section.icon,
                    color: section.color,
                    studyGuide: getStudyGuide(section.name)
                };
            }));

            setStats(subjectStats);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const getSubjectDescription = (name: string) => {
        const desc: Record<string, string> = {
            'Mathematics': 'Elementary operations, algebra, geometry, functions, and statistics.',
            'Reasoning on texts and data': 'Logic, deduction, and interpretation of complex datasets.',
            'Biology': 'From biological molecules to anatomy and ecosystems.',
            'Chemistry': 'Atomic structure, stoichiometry, reactions, and organic chemistry.',
            'Physics': 'Mechanics, fluids, thermodynamics, and electromagnetism.'
        };
        return desc[name] || 'Master the concepts and practice questions for this subject.';
    };

    const getStudyGuide = (name: string) => {
        const guides: Record<string, string> = {
            'Mathematics': 'Focus on formula derivation and high-speed mental math. Practice past problems with a timer to improve efficiency.',
            'Reasoning on texts and data': 'Read academic journals and data reports. Practice identifying logical fallacies and data trends quickly.',
            'Biology': 'Use active recall and spaced repetition for vocabulary. Diagrams are key—ensure you can draw and label organ systems.',
            'Chemistry': 'Understand the periodic table trends first. Focus on stoichiometry calculations and reaction mechanics rather than pure memorization.',
            'Physics': 'Master the base units and dimensional analysis. Most problems are solved by identifying which conservation law applies.'
        };
        return guides[name] || 'Start with fundamental concepts, then move to timed practice sessions. Review every mistake in detail.';
    };

    const handlePracticeSubject = async (subject: string) => {
        if (activeExam?.id === 'ielts-academic') {
            if (subject === 'Speaking') {
                navigate('/speaking');
                return;
            }
            if (subject === 'Academic Reading') {
                const { data } = await (supabase as any).from('reading_tests').select('id').limit(1).single();
                if (data) navigate(`/reading/${data.id}`);
                else alert('No Reading tests available. Please add one in Admin.');
                return;
            }
            if (subject === 'Listening') {
                const { data } = await (supabase as any).from('listening_tests').select('id').limit(1).single();
                if (data) navigate(`/listening/${data.id}`);
                else alert('No Listening tests available. Please add one in Admin.');
                return;
            }
            if (subject === 'Academic Writing') {
                const { data } = await (supabase as any).from('writing_tasks').select('id').limit(1).single();
                if (data) navigate(`/writing/${data.id}`);
                else alert('No Writing tasks available. Please add one in Admin.');
                return;
            }
        }

        const params = new URLSearchParams({
            subject,
            count: '10',
            mode: 'practice'
        });
        navigate(`/start-test?${params.toString()}`);
    };

    return <Layout>{loading ? <DeskLoading /> : <DeskSubjects stats={stats} onPractise={handlePracticeSubject} />}</Layout>;
}
