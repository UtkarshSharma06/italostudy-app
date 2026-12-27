import { IS_NATIVE_APP } from '@/lib/nativeApp';
import { shareFile } from '@/lib/savePdf';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';

export type InvoiceType = 'subscription' | 'course' | 'bundle';

function escapeHtml(val: unknown): string {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

const CURRENCY_SYMBOLS: Record<string, string> = {
    EUR: '€',
    INR: '₹',
    USD: '$',
    GBP: '£',
    TRY: '₺',
    BDT: '৳',
    PKR: 'PKR ',
    AED: 'AED ',
    SAR: 'SAR ',
    CAD: 'CA$',
    AUD: 'A$',
};

function formatInvoiceMoney(amount: number | string | null | undefined, currency?: string | null): string {
    const code = (currency || 'EUR').toUpperCase();
    const num = Number(amount || 0);
    const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
    const formatted = num.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `${symbol}${formatted}`;
}

const DEFAULT_PLAN_FEATURES: Record<string, string[]> = {
    global_plus: [
        'Unlimited Practice Questions across All Exams',
        'All Full-Length Official Mock Exams & Analytics',
        '24/7 CEnT-S Seat Tracker (Telegram + Web)',
        'AI Doubt Solver & Detailed Explanations',
        '1-to-1 Admission Concierge & Personalized Study Planner',
    ],
    global: [
        'Unlimited Practice Questions across All Exams',
        'All Full-Length Official Mock Exams & Analytics',
        '24/7 CEnT-S Seat Tracker (Telegram + Web)',
        'AI Doubt Solver & Detailed Explanations',
        '1-to-1 Admission Concierge & Personalized Study Planner',
    ],
    elite: [
        'Unlimited Practice Questions across All Exams',
        'All Full-Length Official Mock Exams & Analytics',
        '24/7 CEnT-S Seat Tracker (Telegram + Web)',
        'AI Doubt Solver & Detailed Explanations',
        'Admission Concierge & Study Planner',
    ],
    pro: [
        'Unlimited Practice Questions',
        'Timed Mock Tests & Performance Analytics',
        'Step-by-Step Solution Breakdowns',
    ],
    explorer: ['Daily Practice Sample Questions', 'Starter Mock Exam Access'],
};

const getFallbackPlanName = (tier: string) => {
    const key = (tier || '').toLowerCase();
    const tiers: Record<string, string> = {
        explorer: 'Explorer Plan',
        free: 'Explorer Plan',
        initiate: 'Explorer Plan',
        pro: 'Exam Prep Plan',
        elite: 'Global Admission Plan',
        global: 'Global Admission Plan',
        global_plus: 'Global Plus Pass',
    };
    return tiers[key] || 'ItaloStudy Plan';
};

const formatExpiry = (days: number) => {
    if (days >= 365) return `${Math.floor(days / 365)} year access`;
    if (days >= 30) return `${Math.floor(days / 30)} months access`;
    return `${days} days access`;
};

async function resolvePlanEntitlements(planId: string) {
    const fallbackKey = (planId || 'explorer').toLowerCase();
    const result: {
        planName: string;
        features: string[];
        autoIncludeAllCourses: boolean;
        courses: Array<{ id: string; title: string }>;
        books: Array<{ id: string; title: string }>;
    } = {
        planName: getFallbackPlanName(planId),
        features: DEFAULT_PLAN_FEATURES[fallbackKey] || [],
        autoIncludeAllCourses: fallbackKey === 'global_plus',
        courses: [],
        books: [],
    };

    try {
        const { data: pricingSetting } = await (supabase.from('system_settings') as any)
            .select('value')
            .eq('key', 'pricing_plans')
            .maybeSingle();

        const plans: any[] = Array.isArray(pricingSetting?.value?.plans) ? pricingSetting.value.plans : [];
        const matched = plans.find((p: any) => p.id === planId);

        if (matched) {
            result.planName = matched.name || result.planName;
            if (Array.isArray(matched.features) && matched.features.length > 0) {
                result.features = matched.features;
            }
            result.autoIncludeAllCourses =
                Boolean(matched.autoIncludeAllCourses) ||
                (matched.id === 'global_plus' && matched.autoIncludeAllCourses !== false);
        }

        const courseIds: string[] = Array.isArray(matched?.includedCourseIds) ? matched.includedCourseIds : [];
        const productIds: string[] = Array.isArray(matched?.includedProductIds) ? matched.includedProductIds : [];

        const [coursesRes, productsRes] = await Promise.all([
            result.autoIncludeAllCourses
                ? (supabase.from('courses') as any).select('id, title').eq('is_active', true).order('created_at', { ascending: false })
                : courseIds.length > 0
                    ? (supabase.from('courses') as any).select('id, title').in('id', courseIds)
                    : Promise.resolve({ data: [] }),
            productIds.length > 0
                ? (supabase.from('store_products') as any).select('id, title, is_bundle, bundle_items').in('id', productIds)
                : Promise.resolve({ data: [] }),
        ]);

        result.courses = (coursesRes?.data || []).map((c: any) => ({ id: c.id, title: c.title }));

        const directProds: any[] = productsRes?.data || [];
        const childIds: string[] = [];
        directProds.forEach((p: any) => {
            if (p.is_bundle && Array.isArray(p.bundle_items)) {
                p.bundle_items.forEach((cid: string) => childIds.push(cid));
            }
        });

        let childProds: any[] = [];
        if (childIds.length > 0) {
            const { data: cRows } = await (supabase.from('store_products') as any)
                .select('id, title')
                .in('id', childIds);
            childProds = cRows || [];
        }

        const bookSeen = new Set<string>();
        const childMap = new Map<string, any>(childProds.map((c: any) => [c.id, c]));
        directProds.forEach((p: any) => {
            if (p.is_bundle && Array.isArray(p.bundle_items)) {
                p.bundle_items.forEach((cid: string) => {
                    const child = childMap.get(cid);
                    if (child && !bookSeen.has(child.id)) {
                        bookSeen.add(child.id);
                        result.books.push({ id: child.id, title: child.title });
                    }
                });
            } else if (!bookSeen.has(p.id)) {
                bookSeen.add(p.id);
                result.books.push({ id: p.id, title: p.title });
            }
        });
    } catch (err) {
        console.warn('Could not load plan entitlements for invoice:', err);
    }

    return result;
}

function renderIncludedGroupRows(headerLabel: string, titles: string[], subtitle: string, baseCurrency: string): string {
    if (titles.length === 0) return '';
    let html = `
        <tr>
            <td colspan="4" style="padding:12px 12px 6px 12px;background:#fffbeb;border-bottom:1px solid #fef3c7;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.12em;color:#b45309">
                ${escapeHtml(headerLabel)} (${titles.length})
            </td>
        </tr>
    `;
    titles.forEach((t) => {
        html += `
            <tr>
                <td style="padding:10px 0 10px 16px;border-bottom:1px solid #f1f5f9">
                    <div style="font-weight:600;color:#1e293b;font-size:13px">• ${escapeHtml(t)}</div>
                    <div style="font-size:10px;color:#059669;margin-top:2px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em">
                        ${escapeHtml(subtitle)}
                    </div>
                </td>
                <td style="padding:10px 8px;border-bottom:1px solid #f1f5f9;text-align:center;font-weight:600;color:#64748b">1</td>
                <td style="padding:10px 8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;color:#64748b">${formatInvoiceMoney(0, baseCurrency)}</td>
                <td style="padding:10px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:800;color:#059669">INCLUDED</td>
            </tr>
        `;
    });
    return html;
}

/**
 * Generates an HTML invoice matching ItaloStudy Store's invoice layout,
 * branded under ITALOSTUDY PRIVATE LIMITED, showing all Global / Global Plus included items.
 */
export const generateInvoice = async (
    transaction: any,
    profile: any,
    type: InvoiceType = 'subscription',
    courseTxn?: any,
) => {
    // Open window synchronously inside click gesture so browsers don't block the popup
    const popup = typeof window !== 'undefined' && !IS_NATIVE_APP ? window.open('', '_blank') : null;
    if (popup) {
        popup.document.write('<html><body style="font-family:sans-serif;padding:40px;color:#475569;">Preparing your invoice...</body></html>');
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.italostudy.com';
    const rawId =
        type === 'course' || type === 'bundle'
            ? courseTxn?.id || transaction?.id || 'N/A'
            : transaction?.id || 'N/A';
    const shortId = String(rawId).split('-')[0].toUpperCase();
    const createdAt =
        transaction?.created_at || courseTxn?.created_at || new Date().toISOString();
    const issuedDate = format(new Date(createdAt), 'MMMM dd, yyyy');

    const baseCurrency = (
        type === 'course'
            ? courseTxn?.currency || 'EUR'
            : transaction?.currency || 'EUR'
    ).toUpperCase();

    const customerName =
        profile?.first_name || profile?.last_name
            ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
            : profile?.full_name || profile?.display_name || 'Valued Student';
    const customerEmail = profile?.email || '';
    const customerPhone = profile?.phone_number || '';
    const payMethod = (
        transaction?.payment_method ||
        courseTxn?.payment_method ||
        'Secure Gateway'
    ).toUpperCase();

    let itemRowsHtml = '';
    let totalAmount = 0;
    let discountAmount = 0;
    let orderDetailsTitle = 'Digital Access Order';
    let fulfillmentLabel = 'Instant Activation';
    let validUntilHtml = '';

    if (type === 'subscription' && transaction) {
        const planId = transaction.plan_id || transaction.tier || 'explorer';
        const isGlobalPlan = ['global', 'global_plus', 'elite'].includes(String(planId).toLowerCase());
        const ent = await resolvePlanEntitlements(planId);
        const amtNum = Number(transaction.amount || 0);
        totalAmount = amtNum;
        discountAmount = Number(transaction.discount_amount || 0);

        const isPass = String(planId).toLowerCase() === 'global_plus';
        orderDetailsTitle = `${ent.planName} Order`;
        fulfillmentLabel = isPass ? 'Instant Pass Activation' : 'Instant Plan Activation';
        if (profile?.subscription_expiry_date && !isNaN(Date.parse(profile.subscription_expiry_date))) {
            validUntilHtml = `<p>Valid Until: ${escapeHtml(format(new Date(profile.subscription_expiry_date), 'MMMM dd, yyyy'))}</p>`;
        }

        itemRowsHtml += `
            <tr>
                <td style="padding:16px 0;border-bottom:1px solid #f1f5f9">
                    <div style="font-weight:800;color:#0f172a;font-size:15px">${escapeHtml(ent.planName)}</div>
                    <div style="font-size:11px;color:${isGlobalPlan ? '#b45309' : '#4f46e5'};margin-top:4px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em">
                        ${isPass ? 'GLOBAL PLUS PASS · ALL-ACCESS DIGITAL SUBSCRIPTION' : 'SUBSCRIPTION ACCESS · ITALOSTUDY PLATFORM'}
                    </div>
                </td>
                <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:center;font-weight:600;color:#64748b">1</td>
                <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;color:#64748b">${formatInvoiceMoney(amtNum, baseCurrency)}</td>
                <td style="padding:16px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:800;color:#0f172a">${formatInvoiceMoney(amtNum, baseCurrency)}</td>
            </tr>
        `;

        // Always list included plan features, video courses, and store books for Global / Global Plus (and any plan with configured entitlements)
        if (isGlobalPlan || ent.features.length > 0) {
            itemRowsHtml += renderIncludedGroupRows(
                `Included in ${ent.planName} — Platform Access & Features`,
                ent.features,
                `Included with ${ent.planName}`,
                baseCurrency
            );
        }
        if (ent.courses.length > 0 || ent.autoIncludeAllCourses) {
            const courseTitles = [...ent.courses.map((c) => c.title)];
            if (ent.autoIncludeAllCourses) {
                courseTitles.push('All Upcoming Video Courses Added Automatically During Active Period');
            }
            itemRowsHtml += renderIncludedGroupRows(
                `Included in ${ent.planName} — Video Courses`,
                courseTitles,
                `Included with ${ent.planName} · Course Access`,
                baseCurrency
            );
        }
        if (ent.books.length > 0) {
            itemRowsHtml += renderIncludedGroupRows(
                `Included in ${ent.planName} — Store Books & Mock Packs`,
                ent.books.map((b) => b.title),
                `Included with ${ent.planName} · Digital Store Access`,
                baseCurrency
            );
        }
    } else if (type === 'course' && courseTxn) {
        const title = courseTxn.metadata?.course_title || courseTxn.course_title || 'Course Access';
        const expiryLabel = courseTxn.metadata?.expiry_days ? formatExpiry(courseTxn.metadata.expiry_days) : 'Digital Course Access';
        const amtNum = Number(courseTxn.amount_eur || 0);
        totalAmount = amtNum;
        orderDetailsTitle = 'Course Enrollment Order';

        itemRowsHtml += `
            <tr>
                <td style="padding:16px 0;border-bottom:1px solid #f1f5f9">
                    <div style="font-weight:700;color:#0f172a;font-size:14px">${escapeHtml(title)}</div>
                    <div style="font-size:11px;color:#94a3b8;margin-top:2px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">
                        ${escapeHtml(expiryLabel)} · One-Time Purchase
                    </div>
                </td>
                <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:center;font-weight:600;color:#64748b">1</td>
                <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;color:#64748b">${formatInvoiceMoney(amtNum, 'EUR')}</td>
                <td style="padding:16px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:800;color:#0f172a">${formatInvoiceMoney(amtNum, 'EUR')}</td>
            </tr>
        `;
    } else if (type === 'bundle') {
        orderDetailsTitle = 'Course + Plan Bundle Order';
        const courseAmt = courseTxn ? Number(courseTxn.amount_eur || 0) : 0;
        const subAmt = transaction ? Number(transaction.amount || 0) : 0;
        totalAmount = courseAmt + subAmt;

        if (courseTxn) {
            const title = courseTxn.metadata?.course_title || courseTxn.course_title || 'Course Access';
            itemRowsHtml += `
                <tr>
                    <td style="padding:16px 0;border-bottom:1px solid #f1f5f9">
                        <div style="font-weight:700;color:#0f172a;font-size:14px">${escapeHtml(title)}</div>
                        <div style="font-size:11px;color:#94a3b8;margin-top:2px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">Course · One-Time</div>
                    </td>
                    <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:center;font-weight:600;color:#64748b">1</td>
                    <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;color:#64748b">${formatInvoiceMoney(courseAmt, 'EUR')}</td>
                    <td style="padding:16px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:800;color:#0f172a">${formatInvoiceMoney(courseAmt, 'EUR')}</td>
                </tr>
            `;
        }
        if (transaction) {
            const ent = await resolvePlanEntitlements(transaction.plan_id || 'pro');
            itemRowsHtml += `
                <tr>
                    <td style="padding:16px 0;border-bottom:1px solid #f1f5f9">
                        <div style="font-weight:700;color:#0f172a;font-size:14px">${escapeHtml(ent.planName)}</div>
                        <div style="font-size:11px;color:#94a3b8;margin-top:2px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em">Plan Access</div>
                    </td>
                    <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:center;font-weight:600;color:#64748b">1</td>
                    <td style="padding:16px 8px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:600;color:#64748b">${formatInvoiceMoney(subAmt, baseCurrency)}</td>
                    <td style="padding:16px 0;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:800;color:#0f172a">${formatInvoiceMoney(subAmt, baseCurrency)}</td>
                </tr>
            `;
            if (ent.features.length > 0) {
                itemRowsHtml += renderIncludedGroupRows(
                    `Included in ${ent.planName}`,
                    ent.features,
                    `Included with ${ent.planName}`,
                    baseCurrency
                );
            }
        }
    }

    const subtotalVal = totalAmount + discountAmount;
    const html = `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Invoice #${escapeHtml(shortId)} - ITALOSTUDY PRIVATE LIMITED</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;800&family=Inter:wght@400;500;600;700;800&display=swap');
        body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
            margin: 0;
            padding: 0;
            color: #0f172a;
            line-height: 1.5;
            background: #f8fafc;
        }
        .print-toolbar {
            max-width: 800px;
            margin: 20px auto 0;
            display: flex;
            justify-content: flex-end;
        }
        .print-btn {
            background: #0f172a;
            color: #fff;
            border: none;
            border-radius: 10px;
            padding: 10px 18px;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
            letter-spacing: 0.05em;
            text-transform: uppercase;
        }
        .invoice-wrapper {
            max-width: 800px;
            margin: 20px auto 40px;
            background: #fff;
            padding: 56px;
            border-radius: 24px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.04);
            border: 1px solid #f1f5f9;
            position: relative;
        }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 44px; gap: 24px; }
        .brand { display: flex; flex-direction: column; gap: 8px; }
        .brand-top { display: flex; align-items: center; gap: 12px; }
        .brand-logo { height: 42px; width: auto; object-fit: contain; }
        .brand-divider { width: 2px; height: 24px; background: #e2e8f0; }
        .brand-text { font-family: 'Outfit', sans-serif; font-weight: 800; text-transform: uppercase; letter-spacing: 0.22em; font-size: 13px; color: #0f172a; }
        .company-legal { font-size: 12px; font-weight: 800; letter-spacing: 0.06em; color: #0f172a; text-transform: uppercase; }
        .company-sub { font-size: 11px; color: #64748b; font-weight: 500; }
        .invoice-meta { text-align: right; }
        .invoice-title { font-family: 'Outfit', sans-serif; font-weight: 800; font-size: 32px; margin: 0; line-height: 1; color: #0f172a; }
        .invoice-id { font-family: monospace; color: #475569; font-size: 13px; margin: 10px 0 6px; font-weight: 700; background: #f1f5f9; padding: 4px 12px; border-radius: 8px; display: inline-block; }

        .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; margin-bottom: 42px; padding-top: 28px; border-top: 1px solid #f1f5f9; }
        .meta-box h4 { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.18em; color: #94a3b8; margin: 0 0 10px 0; }
        .meta-box p { margin: 2px 0; font-size: 13px; font-weight: 600; color: #334155; }
        .meta-box strong { color: #0f172a; font-weight: 700; }

        table { width: 100%; border-collapse: collapse; margin-bottom: 34px; }
        th { text-align: left; font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.15em; color: #94a3b8; padding-bottom: 12px; border-bottom: 2px solid #0f172a; }

        .total-section { margin-left: auto; width: 340px; background: #f8fafc; padding: 24px; border-radius: 20px; border: 1px solid #f1f5f9; }
        .total-row { display: flex; justify-content: space-between; padding: 7px 0; font-size: 13px; font-weight: 600; color: #64748b; }
        .total-row.grand { padding-top: 14px; border-top: 2px solid #e2e8f0; margin-top: 10px; align-items: center; }
        .total-row.grand > span:last-child { font-family: 'Outfit', sans-serif; font-weight: 800; font-size: 26px; color: #0f172a; }
        .total-row.discount { color: #10b981; }

        .support-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px 18px; margin: 28px 0 0; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .support-box-title { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.14em; color: #64748b; }
        .support-box-value { font-size: 13px; font-weight: 700; color: #0f172a; }

        .footer { margin-top: 40px; text-align: center; border-top: 1px solid #f1f5f9; padding-top: 24px; }
        .footer p { font-size: 11px; color: #64748b; font-weight: 500; margin: 4px 0; }
        .footer .legal-line { font-weight: 800; color: #0f172a; letter-spacing: 0.04em; text-transform: uppercase; margin-top: 8px; }

        @media print {
            body { background: #fff; }
            .print-toolbar { display: none !important; }
            .invoice-wrapper { margin: 0; box-shadow: none; border: none; padding: 12px; }
            .total-section { background: #fff !important; border: 1px solid #e2e8f0; }
        }
    </style>
</head>
<body>
    <div class="print-toolbar">
        <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
    </div>
    <div class="invoice-wrapper">
        <div class="header">
            <div class="brand">
                <div class="brand-top">
                    <img src="${escapeHtml(origin)}/logo.webp" class="brand-logo" alt="ItaloStudy" onerror="this.style.display='none'">
                    <div class="brand-divider"></div>
                    <span class="brand-text">Learning App</span>
                </div>
                <div class="company-legal">ITALOSTUDY PRIVATE LIMITED</div>
                <div class="company-sub">Official Exam Prep & Digital Learning Platform · info@italostudy.com</div>
            </div>
            <div class="invoice-meta">
                <h1 class="invoice-title">INVOICE</h1>
                <p class="invoice-id">#${escapeHtml(shortId)}</p>
                <p style="font-size:13px; font-weight:700; color:#64748b; margin-top:4px;">
                    Issued on ${escapeHtml(issuedDate)}
                </p>
            </div>
        </div>

        <div class="meta-grid">
            <div class="meta-box">
                <h4>Billed To</h4>
                <p><strong>${escapeHtml(customerName)}</strong></p>
                ${customerEmail ? `<p>${escapeHtml(customerEmail)}</p>` : ''}
                ${customerPhone ? `<p>${escapeHtml(customerPhone)}</p>` : ''}
            </div>
            <div class="meta-box">
                <h4>Order Details</h4>
                <p><strong>${escapeHtml(orderDetailsTitle)}</strong></p>
                <p>Fulfillment: ${escapeHtml(fulfillmentLabel)}</p>
                <p>Payment: ${escapeHtml(payMethod)}</p>
                ${validUntilHtml}
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>Description</th>
                    <th style="text-align:center">Qty</th>
                    <th style="text-align:right">Unit Price</th>
                    <th style="text-align:right">Amount</th>
                </tr>
            </thead>
            <tbody>
                ${itemRowsHtml}
            </tbody>
        </table>

        <div class="total-section">
            <div class="total-row">
                <span>Subtotal</span>
                <span>${formatInvoiceMoney(subtotalVal, baseCurrency)}</span>
            </div>
            <div class="total-row">
                <span>Tax (GST)</span>
                <span>${formatInvoiceMoney(0, baseCurrency)}</span>
            </div>
            ${discountAmount > 0 ? `
            <div class="total-row discount">
                <span>Discount</span>
                <span>- ${formatInvoiceMoney(discountAmount, baseCurrency)}</span>
            </div>
            ` : ''}
            <div class="total-row grand">
                <div style="display:flex; flex-direction:column">
                    <span style="font-weight:800; color:#0f172a; text-transform:uppercase; letter-spacing:0.1em; font-size:11px">Total Amount</span>
                    <span style="font-size:9px; font-weight:700; color:#94a3b8; margin-top:2px; text-transform:uppercase; letter-spacing:0.05em">Paid in Full</span>
                </div>
                <span>${formatInvoiceMoney(totalAmount, baseCurrency)}</span>
            </div>
        </div>

        <div class="support-box">
            <div>
                <div class="support-box-title">Contact Support</div>
                <div class="support-box-value">Need help with your plan, course, or invoice? Email info@italostudy.com</div>
            </div>
            <div style="font-size:12px; font-weight:700; color:#4f46e5;">info@italostudy.com</div>
        </div>

        <div class="footer">
            <p class="legal-line">ITALOSTUDY PRIVATE LIMITED</p>
            <p>Thank you for your purchase from ItaloStudy (operated by ITALOSTUDY PRIVATE LIMITED).</p>
            <p>This is a computer generated invoice and does not require a physical signature.</p>
            <p>© ${new Date().getFullYear()} ITALOSTUDY PRIVATE LIMITED · info@italostudy.com</p>
        </div>
    </div>

    <script>
        window.onload = function() {
            setTimeout(function() {
                window.print();
            }, 600);
        };
    </script>
</body>
</html>`;

    if (IS_NATIVE_APP) {
        await shareFile(`ItaloStudy-invoice-${shortId}.html`, html);
        return;
    }

    if (popup) {
        popup.document.open();
        popup.document.write(html);
        popup.document.close();
        setTimeout(() => {
            try { popup.print(); } catch { /* ignore */ }
        }, 500);
    } else {
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
    }
};
