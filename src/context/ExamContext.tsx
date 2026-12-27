import React, { createContext, useContext, useState, useEffect } from 'react';
import { ExamConfig, EXAMS } from '../config/exams';
import { useAuth } from '../lib/auth';
import { supabase } from '@/integrations/supabase/client';

interface ExamContextType {
    activeExam: ExamConfig | null;
    setActiveExam: (examId: string) => Promise<void>;
    allExams: Record<string, ExamConfig>;
    isLoading: boolean;
    refreshExams: () => Promise<Record<string, ExamConfig>>;
}

const ExamContext = createContext<ExamContextType | undefined>(undefined);

// ─── Exam Cache ──────────────────────────────────────────────────────────────
// Exam structure (sections, scoring, syllabus) almost never changes.
// Cache it in localStorage for 1 hour to eliminate a Supabase call on every navigation.
// An older copy still opens the page at once, while a new one loads behind it.
const EXAM_CACHE_KEY = 'italostudy_exams_cache_v3';
const EXAM_CACHE_TTL = 1000 * 60 * 60; // 1 hour

function readExamCache(): { data: Record<string, ExamConfig>; isFresh: boolean } | null {
    try {
        const raw = localStorage.getItem(EXAM_CACHE_KEY);
        if (!raw) return null;
        const { data, cachedAt } = JSON.parse(raw);
        return { data, isFresh: Date.now() - cachedAt <= EXAM_CACHE_TTL };
    } catch {
        return null;
    }
}

function writeExamCache(data: Record<string, ExamConfig>) {
    try {
        localStorage.setItem(EXAM_CACHE_KEY, JSON.stringify({ data, cachedAt: Date.now() }));
    } catch { /* quota full — silent fail */ }
}

export const ExamProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { profile, loading: authLoading } = useAuth();
    const [allExams, setAllExams] = useState<Record<string, ExamConfig>>(() => readExamCache()?.data ?? {});
    const [activeExam, setActiveExamState] = useState<ExamConfig | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const fetchAllExams = async (bypassCache = false) => {
        // Serve from cache if fresh and not forced
        if (!bypassCache) {
            const cached = readExamCache();
            if (cached?.isFresh && Object.keys(cached.data).length > 0) {
                setAllExams(cached.data);
                return cached.data;
            }
        }

        try {
            const { data, error } = await supabase.from('exams').select('*');
            if (error) throw error;

            const examsMap: Record<string, ExamConfig> = {};
            data?.forEach(exam => {
                examsMap[exam.slug] = {
                    id: exam.slug,
                    dbId: exam.id,
                    name: exam.name,
                    durationMinutes: exam.duration_minutes,
                    totalQuestions: exam.total_questions,
                    proctored: exam.proctored,
                    scoring: exam.scoring as any,
                    sections: exam.sections as any,
                    syllabus: exam.syllabus as any,
                    isLive: exam.is_live,
                    isSoon: exam.is_soon,
                    bgGradient: (exam as any).bg_gradient
                } as any;
            });
            setAllExams(examsMap);
            writeExamCache(examsMap); // Persist for next visit
            return examsMap;
        } catch (error) {
            console.error('Error fetching exams:', error);
            return {};
        }
    };

    // FIX #2: Fetch exams immediately on mount — independent of auth.
    // Exam data (sections, scoring) doesn't need the user profile to start loading.
    // We read localStorage cache first (zero network), then revalidate from DB silently.
    useEffect(() => {
        const init = async () => {
            const examsMap = await fetchAllExams();
            // If auth already resolved by the time exams load (cache hit path),
            // set the active exam right away instead of waiting for the second effect.
            if (!authLoading && Object.keys(examsMap).length > 0) {
                const savedExamId = localStorage.getItem('activeExamId');
                const profileExamId = profile?.selected_exam;
                const targetExamId = profileExamId || savedExamId || 'cent-s-prep';
                setActiveExamState(examsMap[targetExamId] || Object.values(examsMap)[0]);
                setIsLoading(false);
            }
        };
        init();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Run once on mount — independent of auth

    // Resolve active exam once both exam data AND auth profile are both ready.
    // This handles the slower path where auth resolves after exams are already loaded.
    useEffect(() => {
        if (authLoading || Object.keys(allExams).length === 0) return;

        const savedExamId = localStorage.getItem('activeExamId');
        const profileExamId = profile?.selected_exam;
        const targetExamId = profileExamId || savedExamId || 'cent-s-prep';

        // ✅ Guard: only update if actually different (prevents double dashboard refresh)
        if (activeExam?.id === targetExamId) return;

        if (allExams[targetExamId]) {
            setActiveExamState(allExams[targetExamId]);
        } else if (Object.keys(allExams).length > 0) {
            setActiveExamState(Object.values(allExams)[0]);
        }
        setIsLoading(false);
    }, [authLoading, profile?.selected_exam, allExams]);

    const setActiveExam = async (examId: string) => {
        if (allExams[examId]) {
            setActiveExamState(allExams[examId]);
            localStorage.setItem('activeExamId', examId);

            if (profile?.id) {
                await supabase
                    .from('profiles')
                    .update({ selected_exam: examId })
                    .eq('id', profile.id);
            }
        }
    };

    return (
        <ExamContext.Provider value={{
            activeExam,
            setActiveExam,
            allExams,
            isLoading: isLoading || authLoading,
            refreshExams: () => fetchAllExams(true) // Always bypass cache on manual refresh
        }}>
            {children}
        </ExamContext.Provider>
    );
};

export const useExam = () => {
    const context = useContext(ExamContext);
    if (context === undefined) {
        throw new Error('useExam must be used within an ExamProvider');
    }
    return context;
};
