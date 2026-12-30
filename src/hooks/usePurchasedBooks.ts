import { usePlanProfile } from '@/hooks/usePlanAccess';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { usePricing } from '@/context/PricingContext';

export interface PurchasedBookItem {
    id: string;
    title: string;
    image?: string;
    type: string;
    orderId?: string;
    source: 'order' | 'plan';
}

export function usePurchasedBooks() {
    const { user } = useAuth() as any;
    const profile = usePlanProfile();
    const { config } = usePricing();
    const [books, setBooks] = useState<PurchasedBookItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    // The app asks these before it sells a book: is the list there, and is it complete?
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const [turn, setTurn] = useState(0);
    useEffect(() => {
        const again = () => setTurn((t) => t + 1);
        window.addEventListener('books-changed', again);
        return () => window.removeEventListener('books-changed', again);
    }, []);

    useEffect(() => {
        if (!user?.id) {
            setBooks([]);
            return;
        }

        let cancelled = false;

        const load = async () => {
            setIsLoading(true);
            try {
                const { data: ordersData, error: ordersError } = await (supabase as any)
                    .from('store_orders')
                    .select(`
                        id,
                        status,
                        created_at,
                        order_items:store_order_items (
                            product:store_products ( id, title, type, images, is_bundle, bundle_items )
                        )
                    `)
                    .eq('user_id', user.id)
                    .in('status', ['paid', 'shipped', 'delivered'])
                    .order('created_at', { ascending: false });

                const collected = new Map<string, PurchasedBookItem>();
                const bundleIdsToFetch = new Set<string>();
                const bundleOrderMap = new Map<string, string>();

                (ordersData || []).forEach((order: any) => {
                    (order.order_items || []).forEach((item: any) => {
                        const prod = item?.product;
                        if (!prod?.id) return;
                        if (!collected.has(prod.id)) {
                            collected.set(prod.id, {
                                id: prod.id,
                                title: prod.title,
                                image: prod.images?.[0],
                                type: prod.type || 'digital',
                                orderId: order.id,
                                source: 'order',
                            });
                        }
                        if (prod.is_bundle && Array.isArray(prod.bundle_items) && prod.bundle_items.length > 0) {
                            prod.bundle_items.forEach((childId: string) => {
                                bundleIdsToFetch.add(childId);
                                if (!bundleOrderMap.has(childId)) bundleOrderMap.set(childId, order.id);
                            });
                        }
                    });
                });

                // Resolve products included in active subscription/season pass (e.g. Global Plus)
                const planId = profile?.selected_plan;
                const expiryOk = !profile?.subscription_expiry_date || new Date(profile.subscription_expiry_date).getTime() > Date.now();
                const activePlan = planId && !['explorer', 'free', ''].includes(planId) && expiryOk
                    ? config?.plans?.find((p) => p.id === planId)
                    : null;
                const planProductIds: string[] = Array.isArray(activePlan?.includedProductIds)
                    ? activePlan!.includedProductIds!
                    : [];

                let incomplete = Boolean(ordersError);
                const extraIds = Array.from(new Set([...bundleIdsToFetch, ...planProductIds]));
                if (extraIds.length > 0) {
                    const { data: extraProds, error: extraError } = await (supabase as any)
                        .from('store_products')
                        .select('id, title, type, images, is_bundle, bundle_items')
                        .in('id', extraIds);

                    if (extraError) incomplete = true;

                    const nestedBundleIds: string[] = [];
                    (extraProds || []).forEach((prod: any) => {
                        if (!collected.has(prod.id)) {
                            collected.set(prod.id, {
                                id: prod.id,
                                title: prod.title,
                                image: prod.images?.[0],
                                type: prod.type || 'digital',
                                orderId: bundleOrderMap.get(prod.id),
                                source: bundleOrderMap.has(prod.id) ? 'order' : 'plan',
                            });
                        }
                        if (prod.is_bundle && Array.isArray(prod.bundle_items)) {
                            prod.bundle_items.forEach((cid: string) => {
                                if (!collected.has(cid)) nestedBundleIds.push(cid);
                            });
                        }
                    });

                    if (nestedBundleIds.length > 0) {
                        const { data: nestedProds } = await (supabase as any)
                            .from('store_products')
                            .select('id, title, type, images')
                            .in('id', nestedBundleIds);
                        (nestedProds || []).forEach((prod: any) => {
                            if (!collected.has(prod.id)) {
                                collected.set(prod.id, {
                                    id: prod.id,
                                    title: prod.title,
                                    image: prod.images?.[0],
                                    type: prod.type || 'digital',
                                    source: 'plan',
                                });
                            }
                        });
                    }
                }

                if (!cancelled) {
                    setBooks(Array.from(collected.values()));
                    setFailed(incomplete);
                }
            } catch (err) {
                console.warn('Failed to fetch purchased books for sidebar:', err);
                if (!cancelled) setFailed(true);
            } finally {
                if (!cancelled) { setIsLoading(false); setReady(true); }
            }
        };

        load();
        return () => { cancelled = true; };
    }, [user?.id, profile?.selected_plan, profile?.subscription_expiry_date, config?.plans, turn]);

    return { books, isLoading, ready, failed };
}
