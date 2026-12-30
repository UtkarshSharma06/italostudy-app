import { useEffect, useMemo, useState } from 'react';
import {
    BookOpen,
    CheckCircle2,
    ChevronDown,
    Crown,
    ExternalLink,
    Loader2,
    Package,
    Search,
    ShoppingBag,
    Sparkles,
    X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { useSearchParams } from 'react-router-dom';
import Layout from '@/components/Layout';
import { Store } from '@/desk/store';
import { examKey, type Book } from '@/desk/shop';
import { isDesk } from '@/desk/on';
import { useExam } from '@/context/ExamContext';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useCurrency } from '@/hooks/useCurrency';
import { usePricing } from '@/context/PricingContext';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { usePurchasedBooks, PurchasedBookItem } from '@/hooks/usePurchasedBooks';
import { cn } from '@/lib/utils';

interface StoreCategory {
    id: string;
    name: string;
    slug: string;
    description?: string | null;
}

interface StoreProduct {
    id: string;
    title: string;
    slug?: string | null;
    description?: string | null;
    price: number;
    discount_price?: number | null;
    currency?: string | null;
    type?: string | null;
    category_id?: string | null;
    images?: string[] | null;
    is_active?: boolean;
    is_bundle?: boolean;
    bundle_items?: string[] | null;
    metadata?: Record<string, any> | null;
}

const STORE_BASE = 'https://store.italostudy.com';

function openExternalStoreUrl(url: string) {
    if (Capacitor.isNativePlatform()) {
        Browser.open({ url });
    } else {
        window.open(url, '_blank', 'noopener,noreferrer');
    }
}

export default function BookStore({ isMobileLayout }: { isMobileLayout?: boolean }) {
    const { profile, loading: authLoading } = useAuth() as any;
    const { formatPrice, getRegionalPrice } = useCurrency();
    const { config, openPricingModal } = usePricing();
    const { isGlobalPlus } = usePlanAccess();
    const { books: ownedBooks, isLoading: isOwnedLoading } = usePurchasedBooks();

    const { activeExam } = useExam();
    const [params, setParams] = useSearchParams();

    const [categories, setCategories] = useState<StoreCategory[]>([]);
    const [products, setProducts] = useState<StoreProduct[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState<'featured' | 'price_low' | 'price_high'>('featured');
    const [expandedBundles, setExpandedBundles] = useState<Record<string, boolean>>({});
    const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

    useEffect(() => {
        let active = true;
        async function fetchStoreCatalog() {
            setIsLoading(true);
            try {
                const sb = supabase as any;
                const [catRes, prodRes] = await Promise.all([
                    sb.from('store_categories').select('id, name, slug, description').order('created_at', { ascending: true }),
                    sb
                        .from('store_products')
                        .select('id, title, slug, description, price, discount_price, currency, type, category_id, images, is_active, is_bundle, bundle_items, metadata, whats_included, faqs, sample_url')
                        .order('created_at', { ascending: false }),
                ]);

                if (!active) return;
                if (catRes.data) setCategories(catRes.data);
                if (prodRes.data) setProducts(prodRes.data);
            } catch (err) {
                console.error('Failed to load mini bookstore catalog:', err);
            } finally {
                if (active) setIsLoading(false);
            }
        }
        fetchStoreCatalog();
        return () => {
            active = false;
        };
    }, []);

    const ownedMap = useMemo(() => {
        const map = new Map<string, PurchasedBookItem>();
        ownedBooks.forEach((b) => map.set(b.id, b));
        return map;
    }, [ownedBooks]);

    const productMap = useMemo(() => {
        const map = new Map<string, StoreProduct>();
        products.forEach((p) => map.set(p.id, p));
        return map;
    }, [products]);

    const categoryMap = useMemo(() => {
        const map = new Map<string, StoreCategory>();
        categories.forEach((c) => map.set(c.id, c));
        return map;
    }, [categories]);

    // Check which products are included in active Global Plus pass (1-year pass)
    const plusPlan = useMemo(
        () =>
            config?.plans?.find(
                (p) =>
                    p.isVisible !== false &&
                    (p.id === 'global_plus' || (Array.isArray(p.includedProductIds) && p.includedProductIds.length > 0))
            ) || null,
        [config?.plans]
    );

    const plusIncludedIds = useMemo(() => {
        const set = new Set<string>();
        const ids = Array.isArray(plusPlan?.includedProductIds) ? plusPlan!.includedProductIds! : [];
        ids.forEach((id) => {
            set.add(id);
            const p = productMap.get(id);
            if (p?.is_bundle && Array.isArray(p.bundle_items)) {
                p.bundle_items.forEach((cid) => set.add(cid));
            }
        });
        return set;
    }, [plusPlan, productMap]);

    const hasActivePlus = Boolean(
        isGlobalPlus ||
            (profile?.selected_plan &&
                plusPlan &&
                profile.selected_plan === plusPlan.id &&
                (!profile.subscription_expiry_date || new Date(profile.subscription_expiry_date).getTime() > Date.now()))
    );

    const activeProducts = useMemo(
        () => products.filter((p) => p.is_active !== false),
        [products]
    );

    const resolveOwnedForProduct = (prod: StoreProduct): PurchasedBookItem | undefined => {
        const direct = ownedMap.get(prod.id);
        if (direct) return direct;
        if (prod.is_bundle && Array.isArray(prod.bundle_items) && prod.bundle_items.length > 0) {
            const firstOwnedChild = prod.bundle_items.map((cid) => ownedMap.get(cid)).find(Boolean);
            const allChildrenOwned = prod.bundle_items.every((cid) => ownedMap.has(cid));
            if (allChildrenOwned && firstOwnedChild) return firstOwnedChild;
        }
        return undefined;
    };

    const ownedCount = useMemo(
        () => activeProducts.filter((p) => Boolean(resolveOwnedForProduct(p))).length,
        [activeProducts, ownedMap]
    );

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        let list = activeProducts.filter((p) => {
            if (selectedCategory === 'owned') {
                if (!resolveOwnedForProduct(p)) return false;
            } else if (selectedCategory !== 'all') {
                if (p.category_id !== selectedCategory) return false;
            }
            if (!q) return true;
            const catName = (p.category_id && categoryMap.get(p.category_id)?.name) || '';
            return (
                p.title.toLowerCase().includes(q) ||
                (p.description || '').toLowerCase().includes(q) ||
                catName.toLowerCase().includes(q)
            );
        });

        if (sortBy === 'price_low') {
            list = [...list].sort(
                (a, b) => Number(a.price || 0) - Number(b.price || 0)
            );
        } else if (sortBy === 'price_high') {
            list = [...list].sort(
                (a, b) => Number(b.price || 0) - Number(a.price || 0)
            );
        }
        return list;
    }, [activeProducts, selectedCategory, search, sortBy, categoryMap, ownedMap]);

    // Group products by store_categories when viewing 'all'
    const groupedSections = useMemo(() => {
        if (selectedCategory !== 'all' || search.trim() !== '') {
            const title =
                selectedCategory === 'owned'
                    ? 'My Purchased & Unlocked Books'
                    : selectedCategory === 'all'
                      ? 'Search Results'
                      : categoryMap.get(selectedCategory)?.name || 'Books';
            return [{ id: selectedCategory, name: title, description: null as string | null, items: filteredProducts }];
        }

        const sections: { id: string; name: string; description?: string | null; items: StoreProduct[] }[] = [];
        const assigned = new Set<string>();

        categories.forEach((cat) => {
            const items = filteredProducts.filter((p) => p.category_id === cat.id);
            if (items.length > 0) {
                items.forEach((i) => assigned.add(i.id));
                sections.push({
                    id: cat.id,
                    name: cat.name,
                    description: cat.description,
                    items,
                });
            }
        });

        const uncategorized = filteredProducts.filter((p) => !assigned.has(p.id));
        if (uncategorized.length > 0) {
            sections.push({
                id: 'other',
                name: 'Other Resources',
                description: null,
                items: uncategorized,
            });
        }

        return sections;
    }, [selectedCategory, search, categories, filteredProducts, categoryMap]);

    const visibleCategories = useMemo(
        () =>
            categories
                .map((cat) => ({
                    ...cat,
                    count: activeProducts.filter((p) => p.category_id === cat.id).length,
                }))
                .filter((cat) => cat.count > 0),
        [categories, activeProducts]
    );

    if (!isMobileLayout && isDesk()) return (
        <Layout showFooter={false}>
            <Store loading={isLoading || isOwnedLoading} list={groupedSections.flatMap((g) => g.items) as Book[]} byId={productMap as unknown as Map<string, Book>} owned={(b) => resolveOwnedForProduct(b)} ownedCount={ownedCount} exam={examKey(activeExam?.id)}
                groups={visibleCategories} group={selectedCategory} setGroup={setSelectedCategory} search={search} setSearch={setSearch} sort={sortBy} setSort={setSortBy}
                inPlus={plusIncludedIds} hasPlus={hasActivePlus || authLoading} onPlans={openPricingModal} book={params.get('book')} orders={params.get('view') === 'orders'}
                open={(to) => { setParams(to as Record<string, string>); window.scrollTo(0, 0); }} />
        </Layout>
    );

    const renderProductCard = (prod: StoreProduct) => {
        const owned = resolveOwnedForProduct(prod);
        const isBundle = Boolean(prod.is_bundle);
        const bundleChildren =
            isBundle && Array.isArray(prod.bundle_items)
                ? prod.bundle_items.map((cid) => productMap.get(cid)).filter(Boolean) as StoreProduct[]
                : [];
        const isBundleOpen = Boolean(expandedBundles[prod.id]);
        const imgUrl = !failedImages[prod.id] ? prod.images?.[0] : '';
        const catName = (prod.category_id && categoryMap.get(prod.category_id)?.name) || 'Study Material';
        const isIncludedInPlus = plusIncludedIds.has(prod.id);

        const salePrice = Number(prod.price || 0);
        const basePrice = Number(prod.discount_price || 0);
        const regionalFinal = getRegionalPrice(salePrice);
        const regionalOrig = getRegionalPrice(basePrice);
        const hasDiscount = basePrice > 0 && salePrice > 0 && salePrice < basePrice;

        const readTargetUrl = owned?.orderId
            ? `${STORE_BASE}/orders?order=${encodeURIComponent(owned.orderId)}&product=${encodeURIComponent(prod.id)}`
            : `${STORE_BASE}/orders?product=${encodeURIComponent(prod.id)}`;
        const productSlugOrId = (prod.slug || prod.id || '').trim();
        const productPageUrl = `${STORE_BASE}/${encodeURIComponent(productSlugOrId)}`;

        return (
            <div
                key={prod.id}
                className={cn(
                    'group bg-white dark:bg-slate-900 rounded-2xl border transition-all duration-200 flex flex-col overflow-hidden shadow-xs hover:shadow-md',
                    owned
                        ? 'border-emerald-200 dark:border-emerald-800/60'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-purple-300 dark:hover:border-purple-700'
                )}
            >
                {/* Cover image */}
                <div className="relative bg-slate-50 dark:bg-slate-800 overflow-hidden">
                    {imgUrl ? (
                        <img
                            src={imgUrl}
                            alt={prod.title}
                            loading="lazy"
                            onError={() => setFailedImages((prev) => ({ ...prev, [prod.id]: true }))}
                            className="w-full h-auto max-h-[460px] object-contain block group-hover:scale-[1.02] transition-transform duration-300"
                        />
                    ) : (
                        <div className="aspect-[16/10] w-full flex items-center justify-center bg-gradient-to-br from-purple-600 to-indigo-700 text-white">
                            <BookOpen className="w-10 h-10 opacity-85" />
                        </div>
                    )}

                    {/* Top badges */}
                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-100 shadow-sm">
                            {catName}
                        </span>
                        {owned ? (
                            <span
                                className={cn(
                                    'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-sm',
                                    owned.source === 'plan'
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'bg-emerald-500 text-white'
                                )}
                            >
                                <CheckCircle2 className="w-3 h-3" />
                                {owned.source === 'plan' ? `${plusPlan?.name || 'Global Plus'}` : 'Purchased'}
                            </span>
                        ) : isBundle ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-600 text-white shadow-sm">
                                <Package className="w-3 h-3" />
                                Bundle{bundleChildren.length > 0 ? ` · ${bundleChildren.length}` : ''}
                            </span>
                        ) : null}
                    </div>
                </div>

                {/* Body */}
                <div className="p-4 flex-1 flex flex-col">
                    <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {prod.title}
                    </h3>

                    {prod.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2 leading-relaxed">
                            {prod.description.replace(/<[^>]+>/g, '')}
                        </p>
                    )}

                    {/* Bundle children dropdown */}
                    {bundleChildren.length > 0 && (
                        <div className="mt-3">
                            <button
                                type="button"
                                onClick={() =>
                                    setExpandedBundles((prev) => ({ ...prev, [prod.id]: !prev[prod.id] }))
                                }
                                className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-purple-50 dark:hover:bg-purple-950/40 border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold text-purple-700 dark:text-purple-300 transition-colors"
                            >
                                <span>
                                    {isBundleOpen ? 'Hide' : 'View'} {bundleChildren.length} book{bundleChildren.length === 1 ? '' : 's'} in bundle
                                </span>
                                <ChevronDown
                                    className={cn('w-3.5 h-3.5 transition-transform duration-200', isBundleOpen && 'rotate-180')}
                                />
                            </button>

                            {isBundleOpen && (
                                <div className="mt-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5 max-h-44 overflow-y-auto">
                                    {bundleChildren.map((child) => {
                                        const cOwned = ownedMap.get(child.id);
                                        const cImg = !failedImages[`child_${child.id}`] ? child.images?.[0] : '';
                                        const childSlugOrId = (child.slug || child.id || '').trim();
                                        const childUrl = cOwned
                                            ? `${STORE_BASE}/orders?${cOwned.orderId ? `order=${encodeURIComponent(cOwned.orderId)}&` : ''}product=${encodeURIComponent(child.id)}`
                                            : `${STORE_BASE}/${encodeURIComponent(childSlugOrId)}`;
                                        return (
                                            <button
                                                key={child.id}
                                                type="button"
                                                onClick={() => openExternalStoreUrl(childUrl)}
                                                className="w-full flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-purple-50/70 dark:hover:bg-purple-950/30 border border-slate-100 dark:border-slate-800 text-left transition-colors"
                                            >
                                                {cImg ? (
                                                    <img
                                                        src={cImg}
                                                        alt={child.title}
                                                        className="w-9 h-auto max-h-14 rounded object-contain shrink-0"
                                                        onError={() =>
                                                            setFailedImages((prev) => ({
                                                                ...prev,
                                                                [`child_${child.id}`]: true,
                                                            }))
                                                        }
                                                    />
                                                ) : (
                                                    <BookOpen className="w-4 h-4 text-purple-500 shrink-0" />
                                                )}
                                                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 line-clamp-1 flex-1">
                                                    {child.title}
                                                </span>
                                                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Price + Action row */}
                    <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/80 mt-4">
                        {owned ? (
                            <>
                                <div className="min-w-0">
                                    <span className="text-[11px] font-black uppercase tracking-wide text-emerald-600 dark:text-emerald-400 block">
                                        {owned.source === 'plan' ? '1-Year Pass Access' : 'Owned in Library'}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Ready on My Orders
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => openExternalStoreUrl(readTargetUrl)}
                                    className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all active:scale-95"
                                >
                                    <BookOpen className="w-3.5 h-3.5" />
                                    Read Now
                                    <ExternalLink className="w-3 h-3 opacity-80" />
                                </button>
                            </>
                        ) : (
                            <>
                                <div className="min-w-0">
                                    <div className="flex items-baseline gap-1.5 flex-wrap">
                                        <span className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                                            {salePrice > 0
                                                ? formatPrice(regionalFinal.amount, regionalFinal.currency)
                                                : 'Free'}
                                        </span>
                                        {hasDiscount && regionalOrig.amount > regionalFinal.amount && (
                                            <span className="text-xs text-slate-400 line-through">
                                                {formatPrice(regionalOrig.amount, regionalOrig.currency)}
                                            </span>
                                        )}
                                    </div>
                                    {isIncludedInPlus && !hasActivePlus && !authLoading && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                            Included in {plusPlan?.name || 'Global Plus'}
                                        </span>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => openExternalStoreUrl(productPageUrl)}
                                    className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-xs transition-all active:scale-95"
                                >
                                    Buy Now
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const content = (
        <div className="min-h-screen bg-[#f8f9fc] dark:bg-slate-950 pb-24 md:pb-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
                {/* Header */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/50 border border-purple-200/80 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 text-[11px] font-black uppercase tracking-wider">
                            <ShoppingBag className="w-3.5 h-3.5" />
                            ItaloStudy Official Store
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                            Book Store &amp; Mock Packs
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
                            Browse theory textbooks, solved mock bundles, and exam guides by category. Already purchased books or unlocked via Global Plus open straight in your My Orders reader.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {plusPlan && !hasActivePlus && !authLoading && Boolean(profile) && (
                            <button
                                type="button"
                                onClick={openPricingModal}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-[#FCD34D] to-[#F59E0B] hover:brightness-105 text-[#111827] text-xs font-bold tracking-tight shadow-[0_6px_18px_-6px_rgba(245,158,11,0.5)] transition-all"
                            >
                                <span>Unlock all in {plusPlan.name}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => openExternalStoreUrl(`${STORE_BASE}/orders`)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-colors"
                        >
                            <BookOpen className="w-4 h-4" />
                            My Store Orders {ownedCount > 0 ? `(${ownedCount})` : ''}
                            <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                        </button>
                    </div>
                </div>

                {/* Search + Category Filters + Sort */}
                <div className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search CEnT-S, IMAT, mock bundles, textbooks…"
                                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:border-purple-500 transition-colors"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as any)}
                            className="h-11 px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-purple-500"
                        >
                            <option value="featured">Sort: Featured</option>
                            <option value="price_low">Price: Low to High</option>
                            <option value="price_high">Price: High to Low</option>
                        </select>
                    </div>

                    {/* Category Tabs */}
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
                        <button
                            type="button"
                            onClick={() => setSelectedCategory('all')}
                            className={cn(
                                'px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all',
                                selectedCategory === 'all'
                                    ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-purple-300'
                            )}
                        >
                            All Books ({activeProducts.length})
                        </button>

                        {ownedCount > 0 && (
                            <button
                                type="button"
                                onClick={() => setSelectedCategory('owned')}
                                className={cn(
                                    'px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all inline-flex items-center gap-1.5',
                                    selectedCategory === 'owned'
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                        : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                )}
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                My Library ({ownedCount})
                            </button>
                        )}

                        {visibleCategories.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => setSelectedCategory(cat.id)}
                                className={cn(
                                    'px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all',
                                    selectedCategory === cat.id
                                        ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-purple-300'
                                )}
                            >
                                {cat.name} ({cat.count})
                            </button>
                        ))}
                    </div>
                </div>

                {/* Product Sections */}
                {isLoading || isOwnedLoading ? (
                    <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
                        <Loader2 className="w-7 h-7 animate-spin text-purple-600" />
                        <span className="text-sm font-medium">Loading store catalog…</span>
                    </div>
                ) : filteredProducts.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 border border-slate-200 dark:border-slate-800 text-center space-y-3">
                        <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">No books found</h3>
                        <p className="text-xs text-slate-500">Try clearing your search or selecting another category.</p>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {groupedSections.map((section) => (
                            <section key={section.id} className="space-y-4">
                                <div className="flex items-end justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                                    <div>
                                        <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                                            {section.name}
                                        </h2>
                                        {section.description && (
                                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                {section.description}
                                            </p>
                                        )}
                                    </div>
                                    <span className="text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                        {section.items.length} item{section.items.length === 1 ? '' : 's'}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 items-start">
                                    {section.items.map(renderProductCard)}
                                </div>
                            </section>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );

    if (isMobileLayout) return content;
    return <Layout showFooter={false}>{content}</Layout>;
}
