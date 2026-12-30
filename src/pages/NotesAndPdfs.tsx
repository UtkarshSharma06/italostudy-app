import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { Notes as DeskNotes } from '@/desk/learn';
import { Loading as DeskLoading } from '@/desk/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { 
    BookOpen, ChevronDown, ChevronRight, FileText, Lock, Unlock, Download, Loader2, 
    Search, LayoutGrid, CheckCircle2, CloudDownload, Star, Dna, FlaskConical, Atom, Sigma, File
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { usePricing } from '@/context/PricingContext';
import { useExam } from '@/context/ExamContext';
import { Helmet } from 'react-helmet-async';

interface Subject {
    id: string;
    title: string;
    exam_model_id?: string | null;
    position: number;
}

interface Chapter {
    id: string;
    subject_id: string;
    title: string;
    position: number;
}

interface Material {
    id: string;
    chapter_id: string;
    title: string;
    pdf_url: string;
    is_free: boolean;
    position: number;
}

const getSubjectConfig = (title: string) => {
    const t = title.toLowerCase();
    if (t.includes('bio')) return { icon: Dna, color: 'text-emerald-500', bg: 'bg-emerald-500', lightBg: 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', desc: 'Detailed notes, concept maps, and chapter-wise PDFs.' };
    if (t.includes('chem')) return { icon: FlaskConical, color: 'text-blue-500', bg: 'bg-blue-500', lightBg: 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400', desc: 'Comprehensive notes, formulas, reactions & PDF guides.' };
    if (t.includes('phys')) return { icon: Atom, color: 'text-purple-500', bg: 'bg-purple-500', lightBg: 'bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400', desc: 'Concepts, derivations, numericals & exam-focused PDFs.' };
    if (t.includes('math')) return { icon: Sigma, color: 'text-orange-500', bg: 'bg-orange-500', lightBg: 'bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400', desc: 'Short notes, formulas, solved examples & practice PDFs.' };
    return { icon: BookOpen, color: 'text-indigo-500', bg: 'bg-indigo-500', lightBg: 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400', desc: 'Study notes, summaries, and downloadable PDF materials.' };
};

export default function NotesAndPdfs() {
    const { profile, loading: authLoading } = useAuth();
    const { openPricingModal } = usePricing();
    const { activeExam } = useExam();
    const navigate = useNavigate();
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [chapters, setChapters] = useState<Chapter[]>([]);
    const [materials, setMaterials] = useState<Material[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoading, setIsLoading] = useState(true);

    const isGlobalPlan = profile?.selected_plan === 'global' || profile?.selected_plan === 'global_plus' || profile?.subscription_tier === 'global' || profile?.role === 'admin' || profile?.role === 'sub_admin';

    useEffect(() => {
        fetchData();
    }, [activeExam?.id]);

    const fetchData = async () => {
        setIsLoading(true);
        const sb = supabase as any;
        const [subRes, chapRes, matRes] = await Promise.all([
            sb.from('pdf_subjects').select('*').order('position', { ascending: true }),
            sb.from('pdf_chapters').select('*').order('position', { ascending: true }),
            sb.from('pdf_materials').select('*').order('position', { ascending: true })
        ]);

        if (subRes.data) setSubjects(subRes.data as Subject[]);
        if (chapRes.data) setChapters(chapRes.data as Chapter[]);
        if (matRes.data) setMaterials(matRes.data as Material[]);
        setIsLoading(false);
    };

    const handleMaterialClick = (material: Material) => {
        if (!material.is_free && !isGlobalPlan) {
            openPricingModal();
            return;
        }
        
        let downloadUrl = material.pdf_url;
        let isDriveLink = false;
        
        if (downloadUrl.includes('drive.google.com/file/d/')) {
            const match = downloadUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
            if (match && match[1]) {
                downloadUrl = `https://drive.google.com/uc?export=download&id=${match[1]}`;
                isDriveLink = true;
            }
        } else if (downloadUrl.includes('drive.google.com/open?id=')) {
             const match = downloadUrl.match(/id=([a-zA-Z0-9_-]+)/);
             if (match && match[1]) {
                 downloadUrl = `https://drive.google.com/uc?export=download&id=${match[1]}`;
                 isDriveLink = true;
             }
        }
        
        if (isDriveLink) {
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.setAttribute('download', `${material.title}.pdf`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } else {
            window.open(downloadUrl, '_blank');
        }
    };

    const mine = subjects.filter(sub => !(activeExam && activeExam.dbId && sub.exam_model_id !== activeExam.dbId));

    return (
        <Layout>
            <Helmet>
                <title>Notes and PDFs | ItaloStudy</title>
            </Helmet>
            <DeskNotes loading={authLoading || isLoading} subjects={mine} chapters={chapters} materials={materials.filter(m => mine.some(s => s.id === chapters.find(c => c.id === m.chapter_id)?.subject_id))} hasPlan={isGlobalPlan} onDownload={handleMaterialClick} />
        </Layout>
    );
}
