import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import Layout from '@/components/Layout';
import { Labs as DeskLabs } from '@/desk/learn';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
    Microscope,
    FlaskConical,
    Zap,
    Info,
    Maximize2,
    RotateCcw,
    Calculator,
    Brain,
    ChevronRight,
    Atom,
    Dna,
    Activity,
    Compass,
    Box,
    Loader2,
    X,
    AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Html } from '@react-three/drei';
import DOMPurify from 'dompurify';

// Modular Imports
import { ModelCanvas } from '@/components/labs/ModelCanvas';
// Modular Imports (Lazy Loaded)
const DNAHelix = React.lazy(() => import('@/components/labs/subjects/biology/DNAHelix').then(module => ({ default: module.DNAHelix })));
const CellStructure = React.lazy(() => import('@/components/labs/subjects/biology/CellStructure').then(module => ({ default: module.CellStructure })));
const SkeletalSystem = React.lazy(() => import('@/components/labs/subjects/biology/SkeletalSystem').then(module => ({ default: module.SkeletalSystem })));
const NervousSystem = React.lazy(() => import('@/components/labs/subjects/biology/NervousSystem').then(module => ({ default: module.NervousSystem })));
const MuscularSystem = React.lazy(() => import('@/components/labs/subjects/biology/MuscularSystem').then(module => ({ default: module.MuscularSystem })));
const BohrAtom = React.lazy(() => import('@/components/labs/subjects/chemistry/BohrAtom').then(module => ({ default: module.BohrAtom })));
const ForceVisualizer = React.lazy(() => import('@/components/labs/subjects/physics/ForceVisualizer').then(module => ({ default: module.ForceVisualizer })));
const TrigCircle = React.lazy(() => import('@/components/labs/subjects/math/TrigCircle').then(module => ({ default: module.TrigCircle })));

const componentMap: Record<string, React.ReactNode> = {
    'DNAHelix': <DNAHelix />,
    'CellStructure': <CellStructure />,
    'SkeletalSystem': <SkeletalSystem />,
    'NervousSystem': <NervousSystem />,
    'MuscularSystem': <MuscularSystem />,
    'BohrAtom': <BohrAtom />,
    'ForceVisualizer': <ForceVisualizer />,
    'TrigCircle': <TrigCircle />
};

type Subject = 'biology' | 'chemistry' | 'physics' | 'math' | 'reasoning';

interface LabModel {
    id: string;
    name: string;
    icon: any;
    component: React.ReactNode;
    description: string;
    concepts: string[];
}

export default function Labs() {
    const { toast } = useToast();
    const [activeSubject, setActiveSubject] = useState<Subject>('biology');
    const [selectedModelId, setSelectedModelId] = useState<string | null>(null);
    const [dbModels, setDbModels] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLibraryOpen, setIsLibraryOpen] = useState(false);
    const [isInfoOpen, setIsInfoOpen] = useState(false);

    const normalizeSubject = (subject: string): string => {
        const lower = (subject || '').toLowerCase();
        if (lower.includes('math')) return 'math';
        if (lower.includes('physic')) return 'physics';
        if (lower.includes('chem')) return 'chemistry';
        if (lower.includes('bio')) return 'biology';
        if (lower.includes('logic') || lower.includes('reason')) return 'reasoning';
        return lower;
    };

    useEffect(() => {
        fetchModels();
    }, []);

    const fetchModels = async () => {
        setIsLoading(true);
        try {
            const { data, error } = await (supabase as any)
                .from('lab_models')
                .select('*');

            if (error) throw error;
            setDbModels(data || []);

            if (data && data.length > 0) {
                // Ensure we scan for subject in lowercase to match activeSubject logic
                const firstForSub = data.find((m: any) => normalizeSubject(m.subject) === activeSubject);
                if (firstForSub) setSelectedModelId(firstForSub.id);
            }
        } catch (error: any) {
            console.error('Fetch error:', error);
            // Fallback to static if table missing
            setDbModels([]);
            toast({
                title: "Error loading labs",
                description: "Could not fetch interactive lab models. Please try again later.",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    };

    const modelsBySubject = useMemo(() => {
        const grouped: Record<string, Record<string, any[]>> = {};
        dbModels.forEach(m => {
            const subjectKey = normalizeSubject(m.subject);
            const topicKey = m.topic_title || 'General';

            if (!grouped[subjectKey]) grouped[subjectKey] = {};
            if (!grouped[subjectKey][topicKey]) grouped[subjectKey][topicKey] = [];

            grouped[subjectKey][topicKey].push(m);
        });
        return grouped;
    }, [dbModels]);

    const currentSubjectTopics = modelsBySubject[activeSubject] || {};
    // Flatten for initial selection logic if needed, but we mostly navigate by ID
    const currentModelsFlat = Object.values(currentSubjectTopics).flat();
    const currentModel = currentModelsFlat.find(m => m.id === selectedModelId) || currentModelsFlat[0];

    const subjects = [
        { id: 'biology', name: 'Biology', icon: Microscope, color: 'indigo' },
        { id: 'chemistry', name: 'Chemistry', icon: FlaskConical, color: 'rose' },
        { id: 'physics', name: 'Physics', icon: Zap, color: 'amber' },
        { id: 'math', name: 'Mathematics', icon: Calculator, color: 'emerald' },
        { id: 'reasoning', name: 'Reasoning', icon: Brain, color: 'indigo' }
    ];

    const stage = currentModel?.embed_code ? (
                        <div className="dk-lb-f">
                            <div
                                className="dk-lb-f"
                                dangerouslySetInnerHTML={{
                                    __html: DOMPurify.sanitize(currentModel.embed_code
                                        .replace(/width="[^"]*"/g, 'width="100%"')
                                        .replace(/height="[^"]*"/g, 'height="100%"')
                                        .replace(/src="([^"]*)"/g, (match, src) => {
                                            const connector = src.includes('?') ? '&' : '?';
                                            const params = 'ui_infos=0&ui_watermark=0&ui_help=0&ui_settings=0&ui_ar=0&ui_vr=0&ui_fullscreen=0&ui_annotations=0&ui_theme=dark';
                                            return `src="${src}${connector}${params}"`;
                                        }), { ADD_TAGS: ['iframe'], ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling'] })
                                }}
                            />
                        </div>
                    ) : (
                        <ModelCanvas environmentType={activeSubject as any}>
                            {isLoading ? (
                                <Html center>
                                    <div className="flex items-center justify-center">
                                        <Loader2 className="w-12 h-12 animate-spin text-indigo-500" />
                                    </div>
                                </Html>
                            ) : currentModel ? (
                                <React.Suspense fallback={<Html center><Loader2 className="w-8 h-8 animate-spin text-indigo-500" /></Html>}>
                                    {componentMap[currentModel.component_id] || <DNAHelix />}
                                </React.Suspense>
                            ) : (
                                <Html center>
                                    <div className="text-slate-500 text-sm font-bold uppercase tracking-widest whitespace-nowrap">
                                        Sector Offline • Map Model in Admin
                                    </div>
                                </Html>
                            )}
                        </ModelCanvas>
                    );

    const pickSubject = (id: Subject) => {
        setActiveSubject(id);
        const all = Object.values(modelsBySubject[id] || {}).flat() as any[];
        setSelectedModelId(all.length > 0 ? all[0].id : null);
    };

    return (
        <Layout>
            <DeskLabs subjects={subjects} subject={activeSubject} onSubject={pickSubject} topics={currentSubjectTopics} model={currentModel} onModel={setSelectedModelId} loading={isLoading} stage={stage} />
        </Layout>
    );
}
