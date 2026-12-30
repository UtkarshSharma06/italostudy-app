import { usePlanProfile } from '@/hooks/usePlanAccess';
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { usePricing, PricingConfig } from '@/context/PricingContext';

export function getPlanCourseEntitlement(
    profile: any,
    config: PricingConfig | null | undefined,
    courseId?: string
): { covered: boolean; planName: string | null } {
    const selectedPlan = profile?.selected_plan;
    if (!selectedPlan || ['explorer', 'free', ''].includes(selectedPlan)) {
        return { covered: false, planName: null };
    }
    if (profile?.subscription_expiry_date && new Date(profile.subscription_expiry_date).getTime() <= Date.now()) {
        return { covered: false, planName: null };
    }

    const activePlan = config?.plans?.find((p) => p.id === selectedPlan);
    if (activePlan) {
        const includesAll =
            Boolean(activePlan.autoIncludeAllCourses) ||
            (activePlan.id === 'global_plus' && activePlan.autoIncludeAllCourses !== false);
        if (includesAll) {
            return { covered: true, planName: activePlan.name || 'Global Plus' };
        }
        if (courseId && Array.isArray(activePlan.includedCourseIds) && activePlan.includedCourseIds.includes(courseId)) {
            return { covered: true, planName: activePlan.name || selectedPlan };
        }
        return { covered: false, planName: activePlan.name || selectedPlan };
    }

    if (selectedPlan === 'global_plus') {
        return { covered: true, planName: 'Global Plus' };
    }

    return { covered: false, planName: null };
}

interface Enrollment {
    id: string;
    course_id: string;
    expires_at: string;
    purchased_at: string;
    amount_paid_eur: number;
    status: string;
}

interface UseCourseAccessReturn {
    hasAccess: boolean;
    enrollment: Enrollment | null;
    isLoading: boolean;
    refetch: () => void;
}

export function useCourseAccess(courseId: string | undefined): UseCourseAccessReturn {
    const { user } = useAuth() as any;
    const profile = usePlanProfile();
    const { config } = usePricing();
    const [hasAccess, setHasAccess] = useState(false);
    const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const checkPlanCourseEntitlement = (): boolean => {
        if (!courseId) return false;
        return getPlanCourseEntitlement(profile, config, courseId).covered;
    };

    const check = async () => {
        if (!user || !courseId) { setIsLoading(false); return; }
        setIsLoading(true);
        const { data } = await (supabase as any)
            .from('course_enrollments')
            .select('*')
            .eq('user_id', user.id)
            .eq('course_id', courseId)
            .eq('status', 'active')
            .gt('expires_at', new Date().toISOString())
            .maybeSingle();
        setEnrollment(data as any || null);
        setHasAccess(Boolean(data) || checkPlanCourseEntitlement());
        setIsLoading(false);
    };

    useEffect(() => { check(); }, [user?.id, courseId, profile?.selected_plan, profile?.subscription_expiry_date, config]);

    return { hasAccess, enrollment, isLoading, refetch: check };
}
