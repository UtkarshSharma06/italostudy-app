import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import { SavedQuestions } from '@/desk/progress';
import { Loading as DeskLoading } from '@/desk/kit';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Bookmark, Target, ChevronRight, LayoutGrid, Search, Trash2, Lock, AlertTriangle, Sparkles, BookOpen, X, ChevronDown, Filter, Folder, Star, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogClose
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { MathText } from '@/components/MathText';
import QuestionMedia from '@/components/QuestionMedia';
import DiagramRenderer from '@/components/DiagramRenderer';
import { MediaContent, DiagramData } from '@/types/test';

interface BookmarkedQuestion {
    id: string;
    question_id: string;
    created_at: string;
    display: {
        subject: string;
        text: string;
        passage?: string;
        difficulty: string;
        options?: string[];
        correct_index?: number;
        explanation?: string;
        is_corrected?: boolean;
        media?: MediaContent | null;
        diagram?: DiagramData | null;
    };
    is_reported_by_user?: boolean;
    admin_message?: string | null;
}

export default function Bookmarks() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();
    const [bookmarks, setBookmarks] = useState<BookmarkedQuestion[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (user) {
            fetchBookmarks();
        }
    }, [user]);

    const fetchBookmarks = async () => {
        setLoading(true);
        try {
            const { data: rawBookmarks, error: bError } = await (supabase as any)
                .from('bookmarked_questions')
                .select('id, question_id, created_at, is_reported_by_user')
                .eq('user_id', user?.id)
                .order('created_at', { ascending: false });

            if (bError) throw bError;
            if (!rawBookmarks || rawBookmarks.length === 0) {
                setBookmarks([]);
                return;
            }

            const questionIds = rawBookmarks.map((b: any) => b.question_id);

            // Fetch from all possible question tables and reports
            const [
                questionsRes,
                readingRes,
                listeningRes,
                reportsRes,
                practiceQuestionsRes, // For master questions from practice_questions
                sessionQuestionsRes   // For master questions from session_questions
            ] = await Promise.all([
                supabase.from('questions').select('id, question_text, passage, subject, topic, options, correct_index, explanation, is_corrected, master_question_id, media, diagram').in('id', questionIds),
                supabase.from('reading_questions').select('id, question_text').in('id', questionIds),
                supabase.from('listening_questions').select('id, question_text').in('id', questionIds),
                supabase.from('question_reports').select('question_id, admin_message').eq('user_id', user?.id),
                supabase.from('practice_questions').select('id, is_corrected, media, passage, question_text, options, explanation'), // Fetch all fields from master (no diagram in these tables)
                supabase.from('session_questions').select('id, is_corrected, media, passage, question_text, options, explanation')   // Fetch all fields from master (no diagram in these tables)
            ]);

            const merged = rawBookmarks.map((b: any) => {
                const qSnapshot = questionsRes.data?.find(x => x.id === b.question_id);
                const r = readingRes.data?.find(x => x.id === b.question_id);
                const l = listeningRes.data?.find(x => x.id === b.question_id);
                const report = reportsRes.data?.find(x => x.question_id === b.question_id);

                let display: BookmarkedQuestion['display'] = {
                    subject: 'Archive',
                    text: 'Question content no longer available',
                    difficulty: 'Standard'
                };

                if (qSnapshot) {
                    // Check if there is a master question with updates
                    let q = qSnapshot;
                    if (qSnapshot.master_question_id) {
                        const foundMaster =
                            practiceQuestionsRes.data?.find((mq: any) => mq.id === qSnapshot.master_question_id) ||
                            sessionQuestionsRes.data?.find((mq: any) => mq.id === qSnapshot.master_question_id);

                        if (foundMaster) {
                            // Use master data if snapshot is missing it OR if master is corrected (has latest fixes)
                            q = {
                                ...qSnapshot,
                                is_corrected: foundMaster.is_corrected || qSnapshot.is_corrected,
                                media: qSnapshot.media || foundMaster.media,
                                diagram: qSnapshot.diagram, // diagram only in questions table, not in master tables
                                passage: qSnapshot.passage || foundMaster.passage
                            };

                            // If master is corrected, prioritize its text/options too
                            if (foundMaster.is_corrected) {
                                q.question_text = foundMaster.question_text || q.question_text;
                                q.options = foundMaster.options || q.options;
                                q.explanation = foundMaster.explanation || q.explanation;
                            }
                        }
                    }

                    // Use topic if subject is generic 'Practice'
                    const subjectDisplay = (q.subject === 'Practice' && q.topic) ? q.topic : (q.subject || 'Practice');
                    display = {
                        subject: subjectDisplay,
                        text: q.question_text,
                        passage: q.passage,
                        difficulty: 'Standard', // difficulty column doesn't exist in questions table
                        options: q.options as string[],
                        correct_index: q.correct_index,
                        explanation: q.explanation,
                        is_corrected: q.is_corrected,
                        media: q.media as unknown as MediaContent,
                        diagram: q.diagram as unknown as DiagramData
                    };
                } else if (r) {
                    display = {
                        subject: 'Reading',
                        text: r.question_text,
                        difficulty: 'IELTS'
                    };
                } else if (l) {
                    display = {
                        subject: 'Listening',
                        text: l.question_text,
                        difficulty: 'IELTS'
                    };
                }

                return { ...b, display, admin_message: report?.admin_message };
            });

            setBookmarks(merged);
        } catch (error) {
            console.error('Error fetching bookmarks:', error);
        } finally {
            setLoading(false);
        }
    };

    const removeBookmark = async (bookmark: BookmarkedQuestion) => {
        // Prevent removal if question is reported and not yet fixed
        if (bookmark.is_reported_by_user && !bookmark.display.is_corrected) {
            toast({
                title: "Action Restricted",
                description: "This bookmark is mandatory until the reported issue is resolved by an admin.",
                variant: "destructive"
            });
            return;
        }

        await (supabase as any)
            .from('bookmarked_questions')
            .delete()
            .eq('id', bookmark.id);

        fetchBookmarks();
    };

    return <Layout>{loading ? <DeskLoading /> : <SavedQuestions items={bookmarks} onRemove={removeBookmark} />}</Layout>;
}
