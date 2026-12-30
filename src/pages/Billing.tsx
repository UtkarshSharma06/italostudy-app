import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import { Billing as DeskBilling } from '@/desk/account';
import { Loading } from '@/desk/kit';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    CreditCard,
    ChevronRight,
    Mail,
    Lock,
    Smartphone,
    Calendar,
    ArrowLeft,
    Zap,
    History,
    ExternalLink,
    AlertCircle,
    BadgeCheck,
    Loader2,
    Receipt,
    ChevronDown,
    Shield,
    FileText,
    ChevronLeft
} from 'lucide-react';
import { countries } from '@/lib/countries';
import { cn } from '@/lib/utils';
import { useCurrency } from '@/hooks/useCurrency';
import { usePricing } from '@/context/PricingContext';
import { generateInvoice } from '@/utils/invoiceGenerator';
import { Download, GraduationCap } from 'lucide-react';
import GlobalPlusUpsell from '@/components/pricing/GlobalPlusUpsell';

export default function Billing() {
    const { user, profile } = useAuth() as any;
    const navigate = useNavigate();
    const { formatPrice } = useCurrency();
    const { config, isLoading: isConfigLoading, openPricingModal } = usePricing();
    const [isLoading, setIsLoading] = useState(true);
    const [transactions, setTransactions] = useState<any[]>([]);
    const [courseTxns, setCourseTxns] = useState<any[]>([]);

    // Fetch Real Billing History from Database
    useEffect(() => {
        const fetchTransactions = async () => {
            if (!user) return;

            setIsLoading(true);
            try {
                // Subscription / Pass transactions (include global_plus and any custom plans; exclude STORE_ORDER)
                const { data, error } = await supabase
                    .from('transactions')
                    .select('*')
                    .eq('user_id', user.id)
                    .eq('status', 'completed')
                    .neq('plan_id', 'STORE_ORDER')
                    .order('created_at', { ascending: false })
                    .limit(100);

                if (error) throw error;
                const txnList: any[] = data || [];
                const activePlan = profile?.selected_plan;
                const expiryOk = !profile?.subscription_expiry_date || new Date(profile.subscription_expiry_date).getTime() > Date.now();
                if (
                    activePlan &&
                    !['explorer', 'free', ''].includes(activePlan) &&
                    expiryOk &&
                    !txnList.some((t: any) => t.plan_id === activePlan)
                ) {
                    txnList.unshift({
                        id: `PLAN-${user.id}`,
                        plan_id: activePlan,
                        amount: 0,
                        currency: 'EUR',
                        payment_method: 'GLOBAL PASS',
                        status: 'completed',
                        created_at: profile?.updated_at || new Date().toISOString(),
                    });
                }
                setTransactions(txnList);

                // Course transactions
                const { data: courseData } = await (supabase as any)
                    .from('course_transactions')
                    .select('*')
                    .eq('user_id', user.id)
                    .eq('status', 'completed')
                    .order('created_at', { ascending: false })
                    .limit(100);
                setCourseTxns(courseData || []);
            } catch (err) {
                console.error('Failed to fetch transactions:', err);
                setTransactions([]);
            } finally {
                setIsLoading(false);
            }
        };

        fetchTransactions();
    }, [user, profile?.selected_plan, profile?.subscription_expiry_date]);

    const getPlanName = (tier: string) => {
        const dynamicMatch = config?.plans?.find((p) => p.id === tier);
        if (dynamicMatch?.name) return dynamicMatch.name;
        const tiers: Record<string, string> = {
            explorer: 'Explorer Plan',
            free: 'Explorer Plan',
            pro: 'Exam Prep Plan',
            elite: 'Global Admission Plan',
            global: 'Global Admission Plan',
            global_plus: 'Global Plus',
        };
        return tiers[tier] || 'Onboarding Plan';
    };

    const free = !profile?.selected_plan || ['explorer', 'free'].includes(profile.selected_plan);
    const bills = [
        ...transactions.map((t) => ({ id: t.id, what: getPlanName(t.plan_id), date: t.created_at, free: t.amount === 0, amount: t.amount === 0 ? 'Free' : formatPrice(t.amount, t.currency), onInvoice: () => generateInvoice(t, { ...profile, email: profile?.email || user?.email }) })),
        ...courseTxns.map((t) => ({ id: t.id, what: t.metadata?.course_title || 'Course', date: t.created_at, free: false, amount: `€${Number(t.amount_eur).toFixed(2)}`, onInvoice: () => generateInvoice(null, { ...profile, email: profile?.email || user?.email }, 'course', t) })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (!profile) return <Layout><Loading /></Layout>;
    return (
        <Layout>
            <DeskBilling loading={isLoading} plan={getPlanName(profile.selected_plan)} free={free} plus={profile.selected_plan === 'global_plus'} until={free ? null : profile.subscription_expiry_date}
                onChange={openPricingModal} bills={bills} />
        </Layout>
    );
}
