import { APP_UI, PURCHASES_ENABLED, RAZORPAY_APP_OPTIONS } from '@/lib/nativeApp';
import { Checkout, PayForm, short, SwitchToPlus } from '@/app-ui/pay';
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, ArrowLeft, ArrowRight, Check, Zap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { initializePaddle, Paddle } from '@paddle/paddle-js';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { usePricing } from '@/context/PricingContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAuth } from '@/lib/auth';
import { openDodoInlineFrame, closeDodoInline } from '@/lib/dodoInline';
import { DodoInlineSkeleton } from '@/components/DodoInlineSkeleton';
import '@/components/pricing/hub-checkout.css';

interface CheckoutModalProps {
    isOpen: boolean;
    onClose: () => void;
    planId: string;
    planName: string;
    amount: number;
    currency: string;
    billingCycle: string;
    durationValue?: number;
    durationUnit?: string;
    regionalPrices?: Record<string, number>;
    isOneTime?: boolean;
}

declare global {
    interface Window {
        Razorpay: any;
        Stripe: any;
        paypal: any;
        Cashfree: any;
    }
}

interface CouponValidationResponse {
    valid: boolean;
    discount_type: 'percent' | 'fixed';
    discount_value: number;
    id: string;
    code: string;
    message?: string;
}

interface RazorpayOrderResponse {
    key_id: string;
    amount: number;
    currency: string;
    transaction_id: string;
    name: string;
    description: string;
    error?: string;
}

interface StripeSessionResponse {
    public_key: string;
    transaction_id: string;
    error?: string;
}

interface CashfreeOrderResponse {
    app_id: string;
    environment: string;
    transaction_id: string;
    customer_id: string;
    customer_email: string;
    customer_phone: string;
    session_id?: string;
    error?: string;
}

interface LemonSqueezyOrderResponse {
    checkout_url: string;
    transaction_id: string;
    error?: string;
}

interface PayPalOrderResponse {
    transaction_id: string;
    error?: string;
}

interface VerifyPaymentResponse {
    success: boolean;
    plan: string;
    tier: string;
    error?: string;
}

export default function CheckoutModal({
    isOpen,
    onClose,
    planId: propPlanId,
    planName: propPlanName,
    amount: propAmount,
    currency,
    billingCycle: propBillingCycle,
    durationValue: propDurationValue,
    durationUnit: propDurationUnit,
    regionalPrices: propRegionalPrices,
    isOneTime: propIsOneTime
}: CheckoutModalProps) {
    if (!PURCHASES_ENABLED) return null;

    const { config } = usePricing();
    const { getPaymentDetails, formatPrice, getRegionalPrice, currency: currentCurrency } = useCurrency();
    const { user, refreshProfile } = useAuth() as any;
    const navigate = useNavigate();

    const [switchedToPlus, setSwitchedToPlus] = useState(false);

    const plusPlan = (config?.plans || []).find(
        (p) =>
            p.isVisible !== false &&
            (p.id === 'global_plus' ||
                p.id.toLowerCase().includes('plus') ||
                p.autoIncludeAllCourses ||
                (p.includedProductIds?.length ?? 0) > 0)
    );
    const plusCycle =
        plusPlan?.cycles?.find((c) => c.isOneTime) || plusPlan?.cycles?.[0];

    const isSwitched = Boolean(switchedToPlus && plusPlan);
    const planId = isSwitched ? plusPlan!.id : propPlanId;
    const planName = isSwitched ? (plusPlan!.name || 'Global Plus') : propPlanName;
    const amount = isSwitched ? (plusCycle?.price ?? plusPlan!.monthlyPrice ?? 109) : propAmount;
    const billingCycle = isSwitched ? (plusCycle?.name || '1 Year Pass') : propBillingCycle;
    const durationValue = isSwitched ? (plusCycle?.durationValue || 1) : propDurationValue;
    const durationUnit = isSwitched ? (plusCycle?.durationUnit || 'years') : propDurationUnit;
    const regionalPrices = isSwitched ? (plusCycle?.regionalPrices || plusPlan!.regionalPrices) : propRegionalPrices;
    const isOneTime = isSwitched ? Boolean(plusCycle?.isOneTime ?? true) : propIsOneTime;

    const isCurrentPlus = Boolean(
        isSwitched ||
        planId === 'global_plus' ||
        String(planId || '').toLowerCase().includes('plus') ||
        isOneTime
    );

    const plusBasePrice = plusCycle?.price ?? plusPlan?.monthlyPrice ?? 109;
    const plusRegMap = plusCycle?.regionalPrices || plusPlan?.regionalPrices;
    const plusRegional = plusPlan ? getRegionalPrice(plusBasePrice, plusRegMap) : null;
    const plusPriceLabel = plusRegional ? formatPrice(plusRegional.amount, plusRegional.currency) : '';

    // Determine actual duration values with better defaults
    const actualDurationValue = durationValue || (
        billingCycle?.toLowerCase().includes('quarter') ? 3 :
            billingCycle?.toLowerCase().includes('year') ? 1 :
                billingCycle?.toLowerCase().includes('annual') ? 1 :
                    billingCycle?.toLowerCase().includes('day') ? 1 :
                        billingCycle?.toLowerCase().includes('daily') ? 1 :
                            billingCycle?.toLowerCase().includes('week') ? 7 :
                                1
    );

    const actualDurationUnit = durationUnit || (
        (billingCycle?.toLowerCase().includes('day') || billingCycle?.toLowerCase().includes('daily') || billingCycle?.toLowerCase().includes('week')) ? 'days' :
            (billingCycle?.toLowerCase().includes('year') || billingCycle?.toLowerCase().includes('annual')) ? 'years' :
                'months'
    ) as 'days' | 'months' | 'years';

    const [couponCode, setCouponCode] = useState('');
    const [isValidating, setIsValidating] = useState(false);
    const [discount, setDiscount] = useState<{ type: 'percent' | 'fixed', value: number, id: string } | null>(null);
    const [gateways, setGateways] = useState<any>({});
    const [isLoadingGateways, setIsLoadingGateways] = useState(true);
    const [isProcessing, setIsProcessing] = useState(false);
    const [selectedGateway, setSelectedGateway] = useState<string | null>(null);
    const [dodoInlineOpen, setDodoInlineOpen] = useState(false);
    const [dodoFrameReady, setDodoFrameReady] = useState(false);
    const [dodoError, setDodoError] = useState<string | null>(null);
    const dodoMountGenRef = useRef(0);
    const [logoFailed, setLogoFailed] = useState(false);
    const [hasLoggedAbandonment, setHasLoggedAbandonment] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setHasLoggedAbandonment(false);
        } else if (!isOpen && !isProcessing && !hasLoggedAbandonment && user) {
            setHasLoggedAbandonment(true);
            supabase.from('checkout_abandonments').insert({
                user_id: user.id,
                email: user.email,
                plan_name: planName
            }).then(({ error }) => {
                if (error) console.error("Failed to log checkout abandonment:", error);
            });
        }
    }, [isOpen, isProcessing, hasLoggedAbandonment, user, planName]);

    const getDurationLabel = () => {
        if (actualDurationValue && actualDurationUnit) {
            if (actualDurationValue === 1 && actualDurationUnit === 'days') return 'Daily';
            if (actualDurationValue === 7 && actualDurationUnit === 'days') return 'Weekly';
            if (actualDurationValue === 1 && actualDurationUnit === 'months') return 'Monthly';
            if (actualDurationValue === 3 && actualDurationUnit === 'months') return 'Quarterly';
            if (actualDurationValue === 1 && actualDurationUnit === 'years') return 'Annual';
            return `${actualDurationValue} ${actualDurationUnit}`;
        }
        return billingCycle === 'monthly' ? 'Monthly' : 'Quarterly';
    };

    // Determine actual amount and currency based on regional prices or conversion
    const priceInfo = getRegionalPrice(amount, regionalPrices);
    const amountInTargetCurrency = priceInfo.amount;
    const targetCurrency = priceInfo.currency;

    const [paddle, setPaddle] = useState<Paddle>();

    const resetDodoInline = () => {
        dodoMountGenRef.current += 1;
        closeDodoInline('app-dodo-checkout-frame');
        setDodoInlineOpen(false);
        setDodoFrameReady(false);
        setDodoError(null);
    };

    useEffect(() => {
        if (isOpen) {
            setSwitchedToPlus(false);
            fetchGateways();
        } else {
            resetDodoInline();
            setSwitchedToPlus(false);
            setIsProcessing(false);
            setSelectedGateway(null);
        }
    }, [isOpen, propPlanId]);

    // Auto-select recommended gateway
    useEffect(() => {
        if (isOpen && !isLoadingGateways && !selectedGateway) {
            if (targetCurrency === 'INR' && gateways.razorpay?.enabled) {
                setSelectedGateway('razorpay');
            } else if (targetCurrency !== 'INR' && gateways.dodo?.enabled) {
                setSelectedGateway('dodo');
            } else if (targetCurrency !== 'INR' && gateways.paypal?.enabled) {
                setSelectedGateway('paypal');
            }
        }
    }, [isOpen, isLoadingGateways, selectedGateway, targetCurrency, gateways]);

    // Escape key closes checkout modal
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    const fetchGateways = async (retries = 3) => {
        setIsLoadingGateways(true);
        for (let i = 0; i < retries; i++) {
            const { data, error } = await (supabase as any).rpc('get_payment_config');

            if (data) {
                setGateways(data);
                setIsLoadingGateways(false);
                loadPaymentScripts(data); // Pass data directly to ensure immediate loading

                // Initialize Paddle
                if (data.paddle?.enabled && data.paddle?.client_token && !paddle) {
                    initializePaddle({
                        environment: data.paddle.environment || 'sandbox',
                        token: data.paddle.client_token
                    }).then(paddleInstance => setPaddle(paddleInstance));
                }
                return; // Success, exit retry loop
            } else if (error) {
                console.warn(`Failed to load payment config (attempt ${i + 1}/${retries})`, error);
                if (i < retries - 1) {
                    await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i))); // 1s, 2s, 4s
                }
            }
        }

        // All retries failed
        console.error('All attempts to load payment config failed');
        toast.error('Failed to load payment options. Please try again later or contact support.');
        setIsLoadingGateways(false);
    };

    const loadPaymentScripts = (config?: any) => {
        const currentGateways = config || gateways;

        // Load Razorpay
        if (!document.querySelector('script[src*="razorpay"]')) {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.async = true;
            document.body.appendChild(script);
        }

        // Load Stripe
        if (!document.querySelector('script[src*="stripe"]')) {
            const script = document.createElement('script');
            script.src = 'https://js.stripe.com/v3/';
            script.async = true;
            document.body.appendChild(script);
        }

        // Load PayPal — vault=true + intent=subscription are REQUIRED for createSubscription API
        if (currentGateways.paypal?.enabled && currentGateways.paypal?.client_id && !document.querySelector('script[src*="paypal.com/sdk/js"]')) {
            const script = document.createElement('script');
            script.src = `https://www.paypal.com/sdk/js?client-id=${currentGateways.paypal.client_id}&currency=EUR&vault=true&intent=subscription`;
            script.async = true;
            document.body.appendChild(script);
        }

        // Load Cashfree
        if (currentGateways.cashfree?.enabled && !document.querySelector('script[src*="cashfree.com/js/v3/cashfree.js"]')) {
            const script = document.createElement('script');
            script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
            script.async = true;
            document.body.appendChild(script);
        }
    };

    const handleValidateCoupon = async () => {
        if (!couponCode.trim()) return;
        setIsValidating(true);
        try {
            const { data: rawData, error } = await (supabase as any).rpc('validate_coupon', { code_input: couponCode });
            if (error) throw error;

            const data = rawData as CouponValidationResponse;

            if (data.valid) {
                const discountObj = {
                    type: data.discount_type,
                    value: data.discount_value,
                    id: data.id
                };

                setDiscount(discountObj);
                toast.success('Coupon applied successfully!');
            } else {
                setDiscount(null);
                toast.error(data.message || 'Invalid coupon');
            }
        } catch (err) {
            console.error('Coupon validation error:', err);
            toast.error('Failed to validate');
        } finally {
            setIsValidating(false);
        }
    };

    const calculateTotal = () => {
        if (!discount) return amountInTargetCurrency;

        let final = amountInTargetCurrency;
        let discountAmount = 0;

        if (discount.type === 'percent') {
            discountAmount = amountInTargetCurrency * (discount.value / 100);
            final = amountInTargetCurrency - discountAmount;
        } else {
            // If fixed discount, we need to know if it's in the target currency or EUR
            // For simplicity, let's assume fixed discounts in the DB are always in EUR
            // So we convert them to target currency if needed
            const rate = amountInTargetCurrency / amount; // Simple ratio if not manually fixed
            const fixedDiscountInTarget = priceInfo.isFixed ? discount.value * (amountInTargetCurrency / amount) : discount.value * rate;

            discountAmount = fixedDiscountInTarget;
            final = amountInTargetCurrency - discountAmount;
        }

        return Math.max(0, final);
    };

    const handleSwitchToPlus = () => {
        if (!plusPlan) return;
        resetDodoInline();
        const ppContainer = document.getElementById('paypal-button-container');
        if (ppContainer) ppContainer.innerHTML = '';
        setIsProcessing(false);
        setSwitchedToPlus(true);
        toast.success(`Switched to ${plusPlan.name || 'Global Plus'} (1-Year All-Access Pass)`);
    };

    const handlePaddle = async () => {
        if (!paddle) {
            toast.error("Paddle not initialized");
            return;
        }

        setIsProcessing(true);
        try {
            // Find Paddle Price ID
            const plan = config?.plans.find(p => p.name === planName || p.id === planId);
            // Note: planId prop might be 'pro' or 'global', but pricing config might use different IDs. 
            // Robust lookup needed.

            let paddlePriceId = plan?.paddleId;

            // Check cycles if applicable
            if (plan?.cycles && billingCycle) {
                const cycle = plan.cycles.find(c =>
                    c.name.toLowerCase().includes(billingCycle.toLowerCase()) ||
                    (c.durationValue === filterDurationValue(billingCycle) && c.durationUnit === filterDurationUnit(billingCycle))
                );
                if (cycle?.paddleId) {
                    paddlePriceId = cycle.paddleId;
                }
            }

            // Fallback for demo/development if no ID found in config, 
            // strict mode would return error here.
            // For now, we will proceed assuming the user might not have set it yet
            // and Paddle might error out or we assume a default.

            if (!paddlePriceId) {
                console.warn("Paddle Price ID not found for this plan/cycle. Using default if available or erroring.");
                // If you want to block: 
                // throw new Error("Paddle Price ID not configured for this plan.");
            }

            // Create local transaction record via RPC
            const { data: transaction, error: rpcError } = await (supabase as any).rpc('create_paddle_transaction', {
                p_plan_id: planId,
                p_amount: calculateTotal(),
                p_currency: targetCurrency
            });

            if (rpcError) throw rpcError;

            if (transaction?.transaction_id) {
                const checkoutOptions: any = {
                    settings: {
                        displayMode: 'overlay',
                        theme: 'light',
                        locale: 'en'
                    },
                    customData: {
                        transaction_id: transaction.transaction_id // Pass local ID for reconciliation
                    },
                    successCallback: () => {
                        toast.error('Paddle verification must be completed through Dodo or Razorpay.');
                        setIsProcessing(false);
                    },
                    closeCallback: () => {
                        setIsProcessing(false);
                    }
                };

                // If we have a price ID, use items
                if (paddlePriceId) {
                    checkoutOptions.items = [{ priceId: paddlePriceId, quantity: 1 }];

                    // Apply discount if exists? 
                    // Paddle client-side discounts are tricky without ID.
                } else {
                    // Fallback to custom amounts if possible (only works if enabled on Paddle account)
                    // Or allow "Flexible" items?
                    // For now, let's try passing items with null priceId and custom amount? No, that's not standard.
                    // We'll throw an error if no price ID is found to prompt the user to config it.
                    throw new Error("Paddle Price ID configuration missing for this plan.");
                }

                paddle.Checkout.open(checkoutOptions);
            } else {
                throw new Error("Failed to create local transaction");
            }

        } catch (error: any) {
            console.error('Paddle Error:', error);
            toast.error(error.message || 'Failed to initiate Paddle checkout');
            setIsProcessing(false);
        }
    };

    // Helper to match duration roughly — NOTE: check 'quarter' BEFORE 'month' to avoid false-positive
    const filterDurationValue = (cycle: string) => {
        if (cycle.includes('quarter')) return 3;
        if (cycle.includes('month')) return 1;
        if (cycle.includes('year')) return 1;
        return 1;
    }

    const filterDurationUnit = (cycle: string) => {
        if (cycle.includes('day')) return 'days';
        if (cycle.includes('year')) return 'years';
        return 'months';
    }

    /**
     * Finds the correct cycle for a plan using multiple strategies in priority order:
     * 1. Match by the actualDurationValue/actualDurationUnit props (most reliable — already resolved by parent)
     * 2. Match by cycle name containing billingCycle string
     * 3. Match by filterDurationValue/filterDurationUnit derived from billingCycle string
     * Falls back to undefined (caller handles missing ID).
     */
    const findMatchingCycle = (plan: any) => {
        if (!plan?.cycles) return undefined;
        // Priority 1: exact durationValue + durationUnit match using already-resolved props
        const byProps = plan.cycles.find((c: any) =>
            c.durationValue === actualDurationValue && c.durationUnit === actualDurationUnit
        );
        if (byProps) return byProps;

        // Priority 2: name contains billing cycle keyword
        const byName = plan.cycles.find((c: any) =>
            c.name.toLowerCase().includes(billingCycle.toLowerCase())
        );
        if (byName) return byName;

        // Priority 3: derive from billingCycle string
        return plan.cycles.find((c: any) =>
            c.durationValue === filterDurationValue(billingCycle) &&
            c.durationUnit === filterDurationUnit(billingCycle)
        );
    };

    // ── Edge Function Retry Helper ───────────────────────────────────────────
    // Invokes an edge function with up to 3 retries and exponential backoff on failure.
    const invokeWithRetry = async (fn: string, body: object, retries = 3): Promise<any> => {
        for (let i = 0; i < retries; i++) {
            const res = await supabase.functions.invoke(fn, { body });
            if (!res.error) return res;

            console.warn(`Edge function '${fn}' failed (attempt ${i + 1}/${retries})...`, res.error);
            if (i < retries - 1) {
                await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i))); // 1s, 2s, 4s
            } else {
                return res; // Return the final error if all retries fail
            }
        }
    };

    const handleRazorpay = async () => {
        setIsProcessing(true);
        try {
            const totalAmount = calculateTotal();

            // 1. Get the Gateway Plan ID (subscriptions) or one-time flag (e.g. Global Plus)
            const plan = config?.plans.find(p => p.id === planId);
            const matchedCycle = findMatchingCycle(plan);
            const isOneTimePlan = Boolean(
                isOneTime ||
                matchedCycle?.isOneTime ||
                planId === 'global_plus' ||
                planId.toLowerCase().includes('plus') ||
                plan?.autoIncludeAllCourses ||
                (plan?.includedProductIds?.length ?? 0) > 0
            );
            const gatewayPlanId = matchedCycle?.razorpayId ?? null;

            if (!isOneTimePlan && !gatewayPlanId) {
                throw new Error('Razorpay Subscription Plan ID is not configured for this cycle.');
            }

            console.log('💳 Razorpay Initiation:', {
                amount: totalAmount,
                currency: targetCurrency,
                gatewayPlanId,
                isOneTimePlan,
            });

            // 2. Create Transaction purely via RPC
            const { data: rawData, error } = await (supabase as any).rpc('create_razorpay_order', {
                p_amount: totalAmount,
                p_currency: targetCurrency,
                p_plan_id: planId,
                p_coupon_id: discount?.id,
                p_duration_value: actualDurationValue,
                p_duration_unit: actualDurationUnit
            });

            if (error) throw error;
            const data = rawData as RazorpayOrderResponse;
            if (data.error) throw new Error(data.error);

            // 3. Create One-Time Order or Subscription on Razorpay Server (with retry)
            const { data: subData, error: subError } = await invokeWithRetry('create-razorpay-order', {
                transactionId: data.transaction_id,
                gatewayPlanId: gatewayPlanId,
                discountedAmount: discount ? totalAmount : undefined,
                currency: targetCurrency,
                couponCode: discount ? couponCode : undefined,
                isOneTime: isOneTimePlan,
            });

            if (subError) throw new Error('Payment server unavailable. Please try again or contact support@italostudy.com');
            if (subData?.error) throw new Error(subData.error);

            // 4. Open Razorpay Checkout (One-time order vs Subscription Auto-Pay)
            const options: Record<string, any> = {
                ...RAZORPAY_APP_OPTIONS,
                key: subData.key_id || data.key_id,
                name: data.name,
                description: isOneTimePlan ? `${planName} (Season Pass)` : data.description,
                ...(subData.is_one_time
                    ? {
                        order_id: subData.order_id,
                        amount: subData.amount,
                        currency: subData.currency || 'INR',
                    }
                    : {
                        subscription_id: subData.subscription_id,
                    }),
                handler: async (response: any) => {
                    if (!response?.razorpay_signature || !response?.razorpay_payment_id) {
                        toast.error('Incomplete Razorpay verification response. Please contact support@italostudy.com.');
                        return;
                    }
                    await verifyRazorpayPlan(data.transaction_id, response);
                },
                modal: {
                    ondismiss: () => {
                        setIsProcessing(false);
                        toast.error('Payment cancelled');
                    }
                },
                theme: { color: '#4F46E5' }
            };

            const razorpay = new window.Razorpay(options);
            razorpay.open();
            setIsProcessing(false);
        } catch (err: any) {
            console.error('Razorpay error:', err);
            toast.error(err?.message || 'Failed to initialize Razorpay. Please try again or contact support@italostudy.com');
            setIsProcessing(false);
        }
    };

    const handleStripe = async () => {
        setIsProcessing(true);
        try {
            const totalAmount = calculateTotal();

            const { data: rawData, error } = await (supabase as any).rpc('create_stripe_session', {
                p_amount: totalAmount,
                p_currency: targetCurrency,
                p_plan_id: planId,
                p_coupon_id: discount?.id,
                p_duration_value: actualDurationValue,
                p_duration_unit: actualDurationUnit
            });

            if (error) throw error;
            const data = rawData as StripeSessionResponse;
            if (data.error) throw new Error(data.error);

            // Stripe requires a real server-side Checkout Session (Secret Key).
            // The public_key alone cannot create a confirmed payment — this gateway
            // must be configured with a backend that creates sessions and returns a redirect URL.
            // Please disable Stripe in Admin Panel until the server-side integration is complete.
            throw new Error(
                'Stripe checkout requires server-side session creation. Please contact support or use another payment method.'
            );

        } catch (err: any) {
            console.error('Stripe error:', err);
            toast.error(err?.message || 'Failed to initialize Stripe');
            setIsProcessing(false);
        }
    };

    const handlePayPal = async () => {
        setIsProcessing(true);
        try {
            const totalAmount = calculateTotal();

            // 1. Get the Gateway Plan ID for PayPal Subscriptions
            const plan = config?.plans.find(p => p.id === planId);
            const matchedCycle = findMatchingCycle(plan);
            const gatewayPlanId = matchedCycle?.paypalId ?? null;

            if (!gatewayPlanId) {
                throw new Error('PayPal Subscription Plan ID is not configured for this cycle.');
            }

            // PayPal doesn't support all currencies (like INR), so we fall back to EUR if needed
            const supportedByPayPal = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'HKD', 'JPY', 'BRL'];
            const paymentCurrency = supportedByPayPal.includes(targetCurrency) ? targetCurrency : 'EUR';
            const paymentAmount = paymentCurrency === targetCurrency ? totalAmount : (totalAmount / (amountInTargetCurrency / amount));

            console.log('💳 PayPal Auto-Pay Initiation:', {
                amount: paymentAmount,
                currency: paymentCurrency,
                gatewayPlanId
            });

            // 2. Create Transaction purely via RPC
            const { data: rawData, error } = await (supabase as any).rpc('create_paypal_order', {
                p_amount: paymentAmount,
                p_currency: paymentCurrency,
                p_plan_id: planId,
                p_coupon_id: discount?.id,
                p_duration_value: actualDurationValue,
                p_duration_unit: actualDurationUnit
            });

            if (error) throw error;
            const data = rawData as PayPalOrderResponse;
            if (data.error) throw new Error(data.error);

            if (!window.paypal) {
                toast.error('PayPal SDK not loaded. Please try again.');
                setIsProcessing(false);
                return;
            }

            // 3. Render PayPal JS SDK Subscriptions Button
            toast.info('Please click the PayPal button below to complete payment');

            // Clear existing buttons if any
            const container = document.getElementById('paypal-button-container');
            if (container) container.innerHTML = '';

            window.paypal.Buttons({
                vault: true,  // Required for createSubscription
                createSubscription: (_data: any, actions: any) => {
                    const req: any = {
                        'plan_id': gatewayPlanId
                    };

                    if (discount) {
                        // PayPal requires singular interval_unit: MONTH, DAY, YEAR (NOT MONTHS/DAYS/YEARS)
                        const unitMap: Record<string, string> = {
                            days: 'DAY',
                            months: 'MONTH',
                            years: 'YEAR',
                        };
                        const pUnit = unitMap[actualDurationUnit.toLowerCase()] || 'MONTH';
                        const originalPaymentAmount = paymentCurrency === targetCurrency ? amountInTargetCurrency : amount;

                        // PayPal discount strategy: override billing cycles.
                        // Sequence 1 = TRIAL (1 billing cycle at discounted price)
                        // Sequence 2 = REGULAR (ongoing at full price)
                        req['plan'] = {
                            billing_cycles: [
                                {
                                    sequence: 1,
                                    tenure_type: 'TRIAL',
                                    total_cycles: 1, // Only ONE discounted cycle
                                    frequency: {
                                        interval_unit: pUnit,
                                        interval_count: actualDurationValue,
                                    },
                                    pricing_scheme: {
                                        fixed_price: {
                                            value: paymentAmount.toFixed(2),
                                            currency_code: paymentCurrency
                                        }
                                    }
                                },
                                {
                                    sequence: 2,
                                    tenure_type: 'REGULAR',
                                    total_cycles: 0, // 0 = infinite
                                    frequency: {
                                        interval_unit: pUnit,
                                        interval_count: actualDurationValue,
                                    },
                                    pricing_scheme: {
                                        fixed_price: {
                                            value: originalPaymentAmount.toFixed(2),
                                            currency_code: paymentCurrency
                                        }
                                    }
                                }
                            ]
                        };
                    }

                    return actions.subscription.create(req);
                },
                onApprove: async (data_pp: any, _actions: any) => {
                    toast.loading('Verifying subscription...');
                    await verifyPayPalPlan(data.transaction_id, data_pp.subscriptionID);
                },
                onError: (err: any) => {
                    console.error('PayPal Checkout Error:', err);
                    toast.error('PayPal payment failed or was cancelled');
                    setIsProcessing(false);
                },
                onCancel: () => {
                    toast.info('PayPal payment cancelled.');
                    setIsProcessing(false);
                }
            }).render('#paypal-button-container');

            setIsProcessing(false);
        } catch (err: any) {
            console.error('PayPal error:', err);
            toast.error(err?.message || 'Failed to initialize PayPal Subscription');
            setIsProcessing(false);
        }
    };

    const finalizeVerifiedPlanUpgrade = async (verifiedPlanName?: string) => {
        toast.success(`Payment successful! Upgraded to ${String(verifiedPlanName || planId).toUpperCase()}`);
        window.dispatchEvent(new Event('premium-upgrade-success'));
        try {
            sessionStorage.removeItem('italostudy_onboarding_in_progress');
            localStorage.removeItem('italostudy_auth_profile_v1');
            Object.keys(localStorage).forEach((k) => {
                if (k.startsWith('italostudy_onb3')) localStorage.removeItem(k);
            });
        } catch { /* ignore */ }
        try {
            await refreshProfile();
        } catch { /* ignore */ }
        setTimeout(() => {
            onClose();
            navigate('/dashboard?upgraded=1', { replace: true });
        }, 1500);
    };

    const verifyRazorpayPlan = async (transactionId: string, rzpResponse: any) => {
        try {
            const { data, error } = await invokeWithRetry('verify-razorpay-plan', {
                transaction_id: transactionId,
                razorpay_payment_id: rzpResponse?.razorpay_payment_id,
                razorpay_order_id: rzpResponse?.razorpay_order_id,
                razorpay_subscription_id: rzpResponse?.razorpay_subscription_id,
                razorpay_signature: rzpResponse?.razorpay_signature,
            });

            if (error) throw new Error(error.message || 'Verification service unavailable.');
            if (!data?.success) {
                throw new Error(data?.error || 'Payment verification failed.');
            }

            await finalizeVerifiedPlanUpgrade(data.plan);
        } catch (err: any) {
            console.error('Razorpay verification error:', err);
            toast.error(err?.message || 'Payment verification failed. Contact support@italostudy.com');
        }
    };

    const verifyPayPalPlan = async (transactionId: string, subscriptionId: string) => {
        try {
            const { data, error } = await invokeWithRetry('verify-paypal-plan', {
                transaction_id: transactionId,
                subscription_id: subscriptionId,
            });

            if (error) throw new Error(error.message || 'Verification service unavailable.');
            if (!data?.success) {
                throw new Error(data?.error || 'PayPal verification failed.');
            }

            await finalizeVerifiedPlanUpgrade(data.plan);
        } catch (err: any) {
            console.error('PayPal verification error:', err);
            toast.error(err?.message || 'PayPal verification failed. Contact support@italostudy.com');
        }
    };



    const handleLemonSqueezy = async () => {
        setIsProcessing(true);
        try {
            const totalAmount = calculateTotal();

            const { data: rawData, error } = await (supabase as any).rpc('create_ls_order', {
                p_amount: totalAmount,
                p_currency: targetCurrency,
                p_plan_id: planId,
                p_coupon_id: discount?.id,
                p_duration_value: actualDurationValue,
                p_duration_unit: actualDurationUnit
            });

            if (error) throw error;
            const data = rawData as LemonSqueezyOrderResponse;
            if (data.error) throw new Error(data.error);

            // Construct Lemon Squeezy Checkout URL (Simulated)
            // In production, you'd use your Store ID and Variant ID
            const LS_CHECKOUT_URL = `https://italostudy.lemonsqueezy.com/checkout/buy/${planId}?embed=1&checkout[custom][transaction_id]=${data.transaction_id}`;

            window.location.href = LS_CHECKOUT_URL;
        } catch (err: any) {
            console.error('Lemon Squeezy error:', err);
            toast.error(err?.message || 'Failed to initialize Lemon Squeezy');
            setIsProcessing(false);
        }
    };

    const handleDodoPayment = async () => {
        setIsProcessing(true);
        try {
            const totalAmount = calculateTotal();

            // 1. Get the Gateway Plan ID (subscriptions) or one-time flag (e.g. Global Plus)
            const plan = config?.plans.find(p => p.id === planId);
            const matchedCycle = findMatchingCycle(plan);
            const isOneTimePlan = Boolean(
                isOneTime ||
                matchedCycle?.isOneTime ||
                planId === 'global_plus' ||
                planId.toLowerCase().includes('plus') ||
                plan?.autoIncludeAllCourses ||
                (plan?.includedProductIds?.length ?? 0) > 0
            );
            
            let gatewayPlanId = matchedCycle?.dodoId ?? null;
            if (targetCurrency === 'PKR' && matchedCycle?.dodoPkrId) {
                gatewayPlanId = matchedCycle.dodoPkrId;
            } else if (targetCurrency === 'BDT' && matchedCycle?.dodoBdtId) {
                gatewayPlanId = matchedCycle.dodoBdtId;
            }

            if (!isOneTimePlan && !gatewayPlanId) {
                throw new Error('Dodo Subscription Plan ID is not configured for this cycle. Please contact support.');
            }

            // 2. Create Transaction via RPC
            const { data: rpcData, error: rpcError } = await (supabase as any).rpc('create_dodo_order', {
                p_amount: totalAmount,
                p_currency: targetCurrency,
                p_plan_id: planId,
                p_coupon_id: discount?.id,
                p_duration_value: actualDurationValue,
                p_duration_unit: actualDurationUnit
            });

            if (rpcError) throw rpcError;
            if (rpcData.error) throw new Error(rpcData.error);

            const transactionId = rpcData.transaction_id;

            // 3. Invoke Edge Function → get Dodo checkout_url (with retry)
            const { data: edgeData, error: edgeError } = await invokeWithRetry('create-dodo-order', {
                transactionId,
                gatewayPlanId,
                amount: totalAmount,
                currency: targetCurrency,
                couponCode: discount ? couponCode : undefined,
                isOneTime: isOneTimePlan,
            });

            if (edgeError) throw new Error('Payment server unavailable. Please try again or contact support@italostudy.com');
            if (edgeData?.error) throw new Error(edgeData.error);
            if (!edgeData?.checkout_url) throw new Error('Invalid session response from Payment Server');

            const { checkout_url } = edgeData;
            const mountGen = ++dodoMountGenRef.current;

            setDodoInlineOpen(true);
            setDodoFrameReady(false);
            setDodoError(null);
            setIsProcessing(false);

            // Allow host container div to mount on next animation frame
            await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
            if (mountGen !== dodoMountGenRef.current) return;

            await openDodoInlineFrame({
                checkoutUrl: checkout_url,
                elementId: 'app-dodo-checkout-frame',
                payButtonText: `Pay ${formatPrice(totalAmount, targetCurrency)}`,
                isActiveMount: () => mountGen === dodoMountGenRef.current,
                onReady: () => {
                    setDodoFrameReady(true);
                    setIsProcessing(false);
                },
                onSuccess: () => {
                    try {
                        sessionStorage.removeItem('italostudy_onboarding_in_progress');
                        localStorage.removeItem('italostudy_auth_profile_v1');
                    } catch { /* ignore */ }
                    resetDodoInline();
                    onClose();
                    navigate(`/payment/callback?order_id=${transactionId}`, { replace: true });
                },
                onError: (msg) => {
                    setDodoError(msg);
                    setDodoFrameReady(false);
                    setIsProcessing(false);
                },
            });

        } catch (err: any) {
            console.error('Dodo Payments error:', err);
            toast.error(err?.message || 'Failed to initialize Dodo Payments');
            resetDodoInline();
            setIsProcessing(false);
        }
    };

    const handleCashfree = async () => {
        setIsProcessing(true);
        try {
            const totalAmount = calculateTotal();

            // 1. Create Transaction via RPC (Simplified)
            const { data: rpcData, error: rpcError } = await (supabase as any).rpc('create_cashfree_order', {
                p_amount: totalAmount,
                p_currency: targetCurrency,
                p_plan_id: planId,
                p_coupon_id: discount?.id,
                p_duration_value: actualDurationValue,
                p_duration_unit: actualDurationUnit
            });

            if (rpcError) throw rpcError;
            if (rpcData.error) throw new Error(rpcData.error);

            const transactionId = rpcData.transaction_id;

            // 2. Invoke Edge Function for Cashfree Session
            const { data: edgeData, error: edgeError } = await supabase.functions.invoke('create-cashfree-order', {
                body: {
                    transactionId,
                    amount: totalAmount,
                    currency: targetCurrency,
                    customerPhone: '9999999999' // Initial fallback, can be refined
                }
            });

            if (edgeError) throw edgeError;
            if (edgeData.error) throw new Error(edgeData.error);

            if (!edgeData.payment_session_id) {
                throw new Error('Invalid session response from Payment Server');
            }

            if (!window.Cashfree) {
                toast.error('Cashfree SDK not loaded');
                setIsProcessing(false);
                return;
            }

            const cashfree = new window.Cashfree({
                mode: edgeData.environment === 'production' ? 'production' : 'sandbox'
            });

            const checkoutOptions = {
                paymentSessionId: edgeData.payment_session_id,
                redirectTarget: "_modal"
            };

            cashfree.checkout(checkoutOptions).then((result: any) => {
                if (result.error) {
                    toast.error(result.error.message || 'Payment failed');
                    setIsProcessing(false);
                } else if (result.paymentDetails) {
                    onClose();
                    navigate(`/payment/callback?order_id=${transactionId}`, { replace: true });
                }
            });

        } catch (err: any) {
            console.error('Cashfree error:', err);
            toast.error(err?.message || 'Failed to initialize Cashfree. Please try again or contact support@italostudy.com');
            setIsProcessing(false);
        }
    };

    if (APP_UI) {
        if (!isOpen) return null;
        const total = short(formatPrice(calculateTotal(), targetCurrency));
        const off = amountInTargetCurrency - calculateTotal();
        const length = `${actualDurationValue} ${actualDurationValue === 1 ? actualDurationUnit.replace(/s$/, '') : actualDurationUnit}`;
        return (
            <Checkout
                popup onBack={onClose} title={planName} text={isCurrentPlus ? `${length}, one payment` : `Renews every ${actualDurationValue === 1 ? actualDurationUnit.replace(/s$/, '') : length} until you cancel`}
                loading={isLoadingGateways} method={selectedGateway} setMethod={setSelectedGateway}
                methods={[
                    targetCurrency === 'INR' && gateways.razorpay?.enabled && { id: 'razorpay', name: 'UPI, card or bank', text: 'Google Pay, Visa, Mastercard' },
                    targetCurrency !== 'INR' && gateways.dodo?.enabled && { id: 'dodo', name: 'Card', text: 'Visa, Mastercard, Apple Pay, Google Pay' },
                    targetCurrency !== 'INR' && gateways.paypal?.enabled && { id: 'paypal', name: 'PayPal', text: 'With your PayPal account' },
                ].filter(Boolean) as any}
                code={couponCode} setCode={setCouponCode} applied={discount ? couponCode : null} onApply={handleValidateCoupon} onRemove={() => { setDiscount(null); setCouponCode(''); }} checking={isValidating}
                lines={off > 0 ? [{ k: 'Price', v: formatPrice(amountInTargetCurrency, targetCurrency) }, { k: 'Discount', v: `−${formatPrice(off, targetCurrency)}`, tone: 'right' }] : []} total={total}
                paypal={<div id="paypal-button-container" hidden={selectedGateway !== 'paypal'} />}
                busy={isProcessing}
                onPay={() => {
                    if (selectedGateway === 'razorpay') handleRazorpay();
                    else if (selectedGateway === 'dodo') handleDodoPayment();
                    else if (selectedGateway === 'paypal') handlePayPal();
                }}
                offer={!isCurrentPlus && plusPlan && <SwitchToPlus name={plusPlan.name || 'Global Plus'} price={short(plusPriceLabel)} onClick={handleSwitchToPlus} />}
                form={dodoInlineOpen && <PayForm onBack={resetDodoInline} ready={dodoFrameReady} error={dodoError} onRetry={handleDodoPayment}><div id="app-dodo-checkout-frame" /></PayForm>}
            />
        );
    }

    return (
        <>
            {isOpen && (
                <div
                    className="hub-overlay hub-checkout-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Secure checkout"
                    onClick={onClose}
                >
                    <div className="hub-modal" onClick={(e) => e.stopPropagation()}>
                        {/* Header */}
                        <div className="hub-mhd">
                            <div className="hub-mhd-l">
                                {!logoFailed ? (
                                    <img
                                        src="/logo.webp"
                                        alt="ItaloStudy"
                                        className="hub-logo-img"
                                        onError={() => setLogoFailed(true)}
                                    />
                                ) : (
                                    <span className="hub-logo-fallback">
                                        <span>italo</span>study
                                    </span>
                                )}
                                <div className="hub-mhd-sep" />
                                <span className="hub-mhd-title">
                                    <svg viewBox="0 0 24 24" aria-hidden="true">
                                        <rect x="4" y="11" width="16" height="10" rx="2" />
                                        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                                    </svg>
                                    Secure checkout
                                </span>
                            </div>
                            <button type="button" className="hub-close" aria-label="Close" data-android-back onClick={onClose}>
                                <svg viewBox="0 0 16 16">
                                    <path d="M4 4l8 8M12 4l-8 8" />
                                </svg>
                            </button>
                        </div>

                        <div className="hub-cv">
                            {/* Left: Order summary + benefits */}
                            <div className="hub-cv-left">
                                <div className={`hub-order-card${isCurrentPlus ? ' !border-[#F59E0B]/55' : ''}`}>
                                    <span className={`hub-best${isCurrentPlus ? ' !bg-[#0E1726] !text-[#FCD34D] !border !border-[#F59E0B]/50' : ''}`}>
                                        {isCurrentPlus ? 'ALL-ACCESS PASS' : 'BEST VALUE'}
                                    </span>
                                    <div className="hub-orow">
                                        {(() => {
                                            const normId = String(planId || '').toLowerCase();
                                            const normName = String(planName || '').toLowerCase();
                                            const tierKey = isCurrentPlus
                                                ? 'plus'
                                                : normId === 'global' || normId === 'elite' || normName.includes('global')
                                                    ? 'global'
                                                    : normId === 'pro' || normName.includes('pro')
                                                        ? 'pro'
                                                        : normId === 'explorer' || normId === 'free'
                                                            ? 'explorer'
                                                            : 'exam';

                                            return (
                                                <div className={`hub-oicon tier-${tierKey}`} aria-hidden="true">
                                                    {tierKey === 'plus' && (
                                                        <svg viewBox="0 0 24 24">
                                                            <path d="M2 19h20" />
                                                            <path d="M3 16 5.5 6.5 10 10.5 12 4.5l2 6 4.5-4L21 16H3Z" />
                                                        </svg>
                                                    )}
                                                    {tierKey === 'global' && (
                                                        <svg viewBox="0 0 24 24">
                                                            <circle cx="12" cy="12" r="9" />
                                                            <path d="M3 12h18" />
                                                            <path d="M12 3a14.5 14.5 0 0 0 0 18 14.5 14.5 0 0 0 0-18Z" />
                                                        </svg>
                                                    )}
                                                    {tierKey === 'pro' && (
                                                        <svg viewBox="0 0 24 24">
                                                            <path d="M13 2 4.5 13.5H12L11 22l8.5-11.5H12L13 2Z" />
                                                        </svg>
                                                    )}
                                                    {tierKey === 'explorer' && (
                                                        <svg viewBox="0 0 24 24">
                                                            <circle cx="12" cy="12" r="9" />
                                                            <polygon points="15.5 8.5 13.4 13.4 8.5 15.5 10.6 10.6 15.5 8.5" />
                                                        </svg>
                                                    )}
                                                    {tierKey === 'exam' && (
                                                        <svg viewBox="0 0 24 24">
                                                            <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17.5H4.5A2.5 2.5 0 0 0 2 22V5.5Z" />
                                                            <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17.5h6.5A2.5 2.5 0 0 1 22 22V5.5Z" />
                                                        </svg>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                        <div className="min-w-0">
                                            <div className="hub-oname">{planName}</div>
                                            <div className="hub-odesc">
                                                {isCurrentPlus
                                                    ? 'All courses, Store books & Global Pro.'
                                                    : 'All premium features. Everywhere.'}
                                            </div>
                                            {isCurrentPlus ? (
                                                <span className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-full bg-[#0E1726] border border-[#F59E0B]/75 text-[#FCD34D] text-[11px] font-bold tracking-tight shadow-[0_2px_8px_rgba(245,158,11,0.18)]">
                                                    <Zap className="w-3 h-3 text-[#F59E0B] fill-[#F59E0B] shrink-0" />
                                                    <span>One-Time Payment · No Auto-Renewal</span>
                                                </span>
                                            ) : (
                                                <span className="hub-obill">
                                                    Billed {getDurationLabel()}
                                                </span>
                                            )}
                                        </div>
                                        <div className="hub-oprice">
                                            {discount && (
                                                <span className="hub-owas">
                                                    {formatPrice(amountInTargetCurrency, targetCurrency)}
                                                </span>
                                            )}
                                            <b>{formatPrice(calculateTotal(), targetCurrency)}</b>
                                            <small>
                                                PER{' '}
                                                {actualDurationUnit === 'days'
                                                    ? actualDurationValue === 7
                                                        ? 'WEEK'
                                                        : 'DAY'
                                                    : actualDurationUnit === 'months'
                                                        ? actualDurationValue === 3
                                                            ? 'QUARTER'
                                                            : 'MONTH'
                                                        : 'YEAR'}
                                            </small>
                                        </div>
                                    </div>
                                </div>

                                <h4>You'll get</h4>
                                <ul className="hub-yget">
                                    <li>
                                        <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M20 6L9 17l-5-5" />
                                        </svg>
                                        <span>
                                            <b>Unlimited access</b> to all content
                                        </span>
                                    </li>
                                    <li>
                                        <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M20 6L9 17l-5-5" />
                                        </svg>
                                        <span>
                                            <b>Mock tests</b> with detailed analysis
                                        </span>
                                    </li>
                                    <li>
                                        <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M20 6L9 17l-5-5" />
                                        </svg>
                                        <span>
                                            <b>Doubtster AI</b> tutor (coming soon · included at launch)
                                        </span>
                                    </li>
                                    <li>
                                        <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M20 6L9 17l-5-5" />
                                        </svg>
                                        <span>
                                            <b>24/7 CEnT-S seat tracker</b>{' '}
                                            <span className="hub-tgw">
                                                <svg className="hub-tg-anim" viewBox="0 0 240 240" width="16" height="16" aria-hidden="true">
                                                    <circle cx="120" cy="120" r="120" fill="#2AABEE" />
                                                    <path fill="#fff" d="M98 175c-3.9 0-3.2-1.5-4.6-5.2L82 132.2 176 80l3.2 2.8-2 3-74 67" />
                                                    <path fill="#fff" d="M98 175c3 0 4.3-1.4 6-3l16-15.6-20-12" />
                                                    <path fill="#fff" d="M100 144.4l48.4 35.7c5.5 3 9.5 1.5 10.9-5.1L179 82.2c2-8-3-11.6-8.3-9.3L57 121c-7.7 3-7.6 7.3-1.4 9.2l30.6 9.5 71-44.8c3.3-2 6.4-.9 3.9 1.3" />
                                                </svg>
                                            </span>
                                        </span>
                                    </li>
                                    <li>
                                        <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M20 6L9 17l-5-5" />
                                        </svg>
                                        <span>
                                            <b>Priority support</b> and multi-device
                                        </span>
                                    </li>
                                    <li>
                                        <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M20 6L9 17l-5-5" />
                                        </svg>
                                        <span>
                                            {isCurrentPlus ? (
                                                <>
                                                    <b>One-time payment</b> — zero recurring auto-renewal
                                                </>
                                            ) : (
                                                <>
                                                    <b>Cancel anytime</b>, no questions asked
                                                </>
                                            )}
                                        </span>
                                    </li>
                                    {isCurrentPlus && (
                                        <>
                                            <li>
                                                <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                                    <path d="M20 6L9 17l-5-5" />
                                                </svg>
                                                <span>
                                                    <b>All Video Courses</b> (active + upcoming batches free)
                                                </span>
                                            </li>
                                            <li>
                                                <svg className="hub-ycheck" viewBox="0 0 24 24" aria-hidden="true">
                                                    <path d="M20 6L9 17l-5-5" />
                                                </svg>
                                                <span>
                                                    <b>All Store Books &amp; Mock Packs</b> unlocked automatically
                                                </span>
                                            </li>
                                        </>
                                    )}
                                </ul>

                                {/* Signature Obsidian + Gold Upsell Card when checking out non-Plus plans */}
                                {!isCurrentPlus && plusPlan && (
                                    <div className="mt-5 rounded-2xl bg-[linear-gradient(155deg,#0E1726_0%,#161C36_60%,#1E1848_100%)] text-white border-[1.5px] border-[#F59E0B]/85 shadow-[0_14px_34px_-16px_rgba(245,158,11,0.45)] p-4 space-y-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FCD34D]">
                                                All-Access Upgrade
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[#FDE68A] text-[10px] font-bold">
                                                1-Year One-Time
                                            </span>
                                        </div>

                                        <div>
                                            <div className="text-sm font-bold text-white tracking-tight">
                                                Switch to {plusPlan.name || 'Global Plus'} instead
                                            </div>
                                            <p className="text-[11.5px] text-slate-300 mt-0.5 leading-snug">
                                                Skip recurring monthly billing and unlock every study resource for your entire exam year:
                                            </p>
                                        </div>

                                        <ul className="space-y-1.5 text-[11.5px] text-slate-100">
                                            <li className="flex items-start gap-2">
                                                <Check className="w-3.5 h-3.5 text-[#FCD34D] shrink-0 mt-0.5" strokeWidth={2.5} />
                                                <span><b>All Video Courses</b> + upcoming batches added free</span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <Check className="w-3.5 h-3.5 text-[#FCD34D] shrink-0 mt-0.5" strokeWidth={2.5} />
                                                <span><b>All Store Books &amp; Mock Packs</b> unlocked immediately</span>
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <Check className="w-3.5 h-3.5 text-[#FCD34D] shrink-0 mt-0.5" strokeWidth={2.5} />
                                                <span><b>1 Full Year of Global Pro</b> — no auto-renewal</span>
                                            </li>
                                        </ul>

                                        <button
                                            type="button"
                                            onClick={handleSwitchToPlus}
                                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#FCD34D] to-[#F59E0B] hover:brightness-105 text-[#111827] text-xs font-extrabold tracking-tight flex items-center justify-center gap-1.5 transition-all shadow-[0_6px_18px_-6px_rgba(245,158,11,0.55)] cursor-pointer"
                                        >
                                            <span>Switch to {plusPlan.name || 'Global Plus'} · {plusPriceLabel}</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Right: Coupon & Payment */}
                            <div className="hub-cv-right">
                                {dodoInlineOpen ? (
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={resetDodoInline}
                                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E6E73] hover:text-[#1D1D1F] transition-colors"
                                            >
                                                <ArrowLeft className="w-3.5 h-3.5" /> Change payment method
                                            </button>
                                            <span className="text-xs font-bold text-[#1D1D1F]">
                                                {formatPrice(calculateTotal(), targetCurrency)}
                                            </span>
                                        </div>

                                        <div className="relative rounded-2xl border border-[#E5E5EA] bg-white p-2 min-h-[340px]">
                                            {!dodoFrameReady && !dodoError && <DodoInlineSkeleton />}
                                            {dodoError ? (
                                                <div className="py-10 px-4 text-center space-y-3">
                                                    <p className="text-xs font-medium text-rose-600">{dodoError}</p>
                                                    <button
                                                        type="button"
                                                        onClick={handleDodoPayment}
                                                        className="px-4 py-2 rounded-xl bg-[#5E4BF2] text-white text-xs font-semibold"
                                                    >
                                                        Reload Payment Form
                                                    </button>
                                                </div>
                                            ) : (
                                                <div id="app-dodo-checkout-frame" className="w-full min-h-[320px]" />
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                <>
                                <h4>Have a coupon?</h4>
                                <div className="hub-coupon">
                                    <input
                                        type="text"
                                        placeholder="Enter coupon code"
                                        value={couponCode}
                                        onChange={(e) => setCouponCode(e.target.value)}
                                        disabled={!!discount}
                                    />
                                    {discount ? (
                                        <button
                                            type="button"
                                            className="remove"
                                            onClick={() => {
                                                setDiscount(null);
                                                setCouponCode('');
                                            }}
                                        >
                                            Remove
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={handleValidateCoupon}
                                            disabled={isValidating || !couponCode.trim()}
                                        >
                                            {isValidating ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Apply'}
                                        </button>
                                    )}
                                </div>

                                <h4>Payment method</h4>
                                {isLoadingGateways ? (
                                    <div className="hub-pmethods">
                                        <div className="h-[68px] rounded-[14px] bg-white/80 animate-pulse border border-[#E5E5EA]" />
                                        <div className="h-[68px] rounded-[14px] bg-white/80 animate-pulse border border-[#E5E5EA]" />
                                    </div>
                                ) : (
                                    <div className="hub-pmethods">
                                        {/* INDIA: Razorpay */}
                                        {targetCurrency === 'INR' && gateways.razorpay?.enabled && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedGateway('razorpay')}
                                                className={cn('hub-pm', selectedGateway === 'razorpay' && 'sel')}
                                            >
                                                <div className="hub-radio" />
                                                <div className="min-w-0">
                                                    <img src="/payments/razorpay.webp" alt="Razorpay" className="hub-gw-logo" />
                                                    <div className="hub-pmeta">UPI, cards, netbanking, wallets</div>
                                                    <div className="hub-plogos">
                                                        <img src="/payments/upi.webp" alt="UPI" />
                                                        <img src="/payments/visa.webp" alt="Visa" />
                                                        <img src="/payments/mastercard.webp" alt="Mastercard" />
                                                        <img src="/payments/googlepay.webp" alt="Google Pay" />
                                                    </div>
                                                </div>
                                                <span className="hub-prec">RECOMMENDED</span>
                                            </button>
                                        )}

                                        {/* GLOBAL: Dodo Payments */}
                                        {targetCurrency !== 'INR' && gateways.dodo?.enabled && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedGateway('dodo')}
                                                className={cn('hub-pm', selectedGateway === 'dodo' && 'sel')}
                                            >
                                                <div className="hub-radio" />
                                                <div className="min-w-0">
                                                    <img src="/payments/dodopayments.webp" alt="Dodo Payments" className="hub-gw-logo dodo" />
                                                    <div className="hub-pmeta">Cards, Apple Pay, Google Pay, wallets</div>
                                                    <div className="hub-plogos">
                                                        <img src="/payments/visa.webp" alt="Visa" />
                                                        <img src="/payments/mastercard.webp" alt="Mastercard" />
                                                        <img src="/payments/applepay.webp" alt="Apple Pay" />
                                                        <img src="/payments/googlepay.webp" alt="Google Pay" />
                                                    </div>
                                                </div>
                                                <span className="hub-prec">RECOMMENDED</span>
                                            </button>
                                        )}

                                        {/* GLOBAL: PayPal */}
                                        {gateways.paypal?.enabled && targetCurrency !== 'INR' && (
                                            <button
                                                type="button"
                                                onClick={() => setSelectedGateway('paypal')}
                                                className={cn('hub-pm', selectedGateway === 'paypal' && 'sel')}
                                            >
                                                <div className="hub-radio" />
                                                <div className="min-w-0">
                                                    <img src="/payments/paypal.webp" alt="PayPal" className="hub-gw-logo" />
                                                    <div className="hub-pmeta">PayPal balance, cards</div>
                                                </div>
                                                <div className="hub-plogos" style={{ marginLeft: 'auto', marginTop: 0 }}>
                                                    <img src="/payments/visa.webp" alt="Visa" />
                                                    <img src="/payments/mastercard.webp" alt="Mastercard" />
                                                </div>
                                            </button>
                                        )}
                                    </div>
                                )}

                                {/* PayPal Subscriptions JS Button Container */}
                                <div
                                    id="paypal-button-container"
                                    className={cn('empty:hidden', selectedGateway === 'paypal' ? 'mb-5' : 'hidden')}
                                />

                                <div className="hub-total">
                                    <span>Total amount</span>
                                    <b>{formatPrice(calculateTotal(), targetCurrency)}</b>
                                </div>

                                <button
                                    type="button"
                                    className="hub-paybtn"
                                    onClick={() => {
                                        if (selectedGateway === 'razorpay') handleRazorpay();
                                        else if (selectedGateway === 'dodo') handleDodoPayment();
                                        else if (selectedGateway === 'paypal') handlePayPal();
                                    }}
                                    disabled={isProcessing || !selectedGateway}
                                >
                                    {isProcessing ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        <>
                                            <svg className="hub-lock" viewBox="0 0 24 24" aria-hidden="true">
                                                <rect x="4" y="11" width="16" height="10" rx="2" />
                                                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                                            </svg>
                                            <span>Pay {formatPrice(calculateTotal(), targetCurrency)} securely</span>
                                        </>
                                    )}
                                </button>

                                <div className="hub-ctrust">
                                    <span>
                                        <svg viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                        </svg>
                                        100% secure
                                    </span>
                                    <span>
                                        <svg viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M13 2L3 14h9l-1 8 10-12h-9z" />
                                        </svg>
                                        Instant access
                                    </span>
                                    <span>
                                        <svg viewBox="0 0 24 24" aria-hidden="true">
                                            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                                            <path d="M3 3v5h5" />
                                        </svg>
                                        Cancel anytime
                                    </span>
                                </div>
                                </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
