import { openNote } from '@/lib/noteFile';
import { toast } from '@/hooks/use-toast';
import { hasGlobalPlan } from '@/lib/plan';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { Notes as DeskNotes } from '@/desk/learn';
import { Loading as DeskLoading } from '@/desk/kit';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { 
    FileText, Lock, Unlock, Download, Loader2, ArrowLeft
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePricing } from '@/context/PricingContext';
import { Helmet } from 'react-helmet-async';

interface Subject {
    id: string;
    title: string;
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

export default function SubjectNotes() {
    const { subjectId } = useParams();
    const navigate = useNavigate();
    const { profile, loading: authLoading } = useAuth();
    const { openPricingModal } = usePricing();
    
    const [subject, setSubject] = useState<Subject | null>(null);
    const [chapters, setChapters] = useState<Chapter[]>([]);
    const [materials, setMaterials] = useState<Material[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

    const isGlobalPlan = hasGlobalPlan(profile) || profile?.role === 'admin' || profile?.role === 'sub_admin';

    useEffect(() => {
        if (subjectId) {
            fetchData();
        }
    }, [subjectId]);

    const fetchData = async () => {
        setIsLoading(true);
        const sb = supabase as any;
        const { data: subData } = await sb.from('pdf_subjects').select('*').eq('id', subjectId).single();
        const { data: chapData } = await sb.from('pdf_chapters').select('*').eq('subject_id', subjectId).order('position', { ascending: true });
        
        let matData = [];
        if (chapData && chapData.length > 0) {
            const chapIds = chapData.map((c: any) => c.id);
            const { data } = await sb.from('pdf_materials').select('*').in('chapter_id', chapIds).order('position', { ascending: true });
            matData = data || [];
        }

        if (subData) setSubject(subData);
        if (chapData) setChapters(chapData as Chapter[]);
        setMaterials(matData as Material[]);
        setIsLoading(false);
    };

    const handleMaterialClick = async (material: Material) => {
        if (!material.is_free && !isGlobalPlan) {
            openPricingModal();
            return;
        }
        
        setDownloadingId(material.id);
        if (!(await openNote(material, true))) toast({ title: 'The file didn’t open', description: 'Check your connection and try again.', variant: 'destructive' });
        
        setDownloadingId(null);
    };

    if (authLoading || isLoading) return <Layout><DeskLoading /></Layout>;

    return (
        <Layout>
            <Helmet>
                <title>{`${subject?.title || 'Subject'} notes and PDFs | ItaloStudy`}</title>
            </Helmet>
            <DeskNotes only loading={false} subjects={subject ? [subject] : []} chapters={chapters} materials={materials} hasPlan={isGlobalPlan} onDownload={handleMaterialClick} />
        </Layout>
    );
}
