import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { initializePaddle, Paddle } from '@paddle/paddle-js';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { usePricing } from '@/context/PricingContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useAuth } from '@/lib/auth';
import { DodoPayments } from 'dodopayments-checkout';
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
    planId,
    planName,
    amount,
    currency,
    billingCycle,
    durationValue,
    durationUnit,
    regionalPrices
}: CheckoutModalProps) {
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
    const [logoFailed, setLogoFailed] = useState(false);
    const { getPaymentDetails, formatPrice, getRegionalPrice, currency: currentCurrency } = useCurrency();
    const { user, refreshProfile } = useAuth() as any;
    const navigate = useNavigate();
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

    useEffect(() => {
        if (isOpen) {
            fetchGateways();
        } else {
            // Reset selection when modal closes so it auto-selects again next time
            setSelectedGateway(null);
        }
    }, [isOpen]);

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

    const { config } = usePricing();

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
                    successCallback: (data: any) => {
                        verifyPayment(transaction.transaction_id, data.transaction_id || 'paddle_txn');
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

            // 1. Get the Gateway Plan ID for Razorpay Subscriptions
            const plan = config?.plans.find(p => p.id === planId);
            const matchedCycle = findMatchingCycle(plan);
            const gatewayPlanId = matchedCycle?.razorpayId ?? null;

            if (!gatewayPlanId) {
                throw new Error('Razorpay Subscription Plan ID is not configured for this cycle.');
            }

            console.log('💳 Razorpay Auto-Pay Initiation:', {
                amount: totalAmount,
                currency: targetCurrency,
                gatewayPlanId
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

            // 3. Create Subscription on Razorpay Server (with retry)
            // Pass discountedAmount so the edge function can create a temp plan at the discounted price
            const { data: subData, error: subError } = await invokeWithRetry('create-razorpay-order', {
                transactionId: data.transaction_id,
                gatewayPlanId: gatewayPlanId,
                discountedAmount: discount ? totalAmount : undefined,
                currency: targetCurrency,
                couponCode: discount ? couponCode : undefined,
            });

            if (subError) throw new Error('Payment server unavailable. Please try again or contact support@italostudy.com');
            if (subData?.error) throw new Error(subData.error);

            // 4. Open Razorpay Checkout for Auto-Pay
            const options = {
                key: data.key_id,
                subscription_id: subData.subscription_id,
                name: data.name,
                description: data.description,
                handler: async (response: any) => {
                    await verifyPayment(data.transaction_id, response.razorpay_payment_id || response.razorpay_subscription_id);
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
                    await verifyPayment(data.transaction_id, data_pp.subscriptionID, data_pp);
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

    const verifyPayment = async (transactionId: string, providerTransactionId: string, metadata: any = {}) => {
        try {
            console.log('🔐 Verifying Payment:', {
                transactionId,
                providerTransactionId,
                metadata
            });

            const { data: rawData, error } = await (supabase as any).rpc('verify_payment', {
                p_transaction_id: transactionId,
                p_provider_transaction_id: providerTransactionId
            });

            if (error) throw error;
            const data = rawData as VerifyPaymentResponse;

            console.log('✅ Payment Verification Response:', data);

            if (!data.success) {
                // Handle retryable errors (e.g. gateway verification temporarily unavailable)
                if ((data as any).retry) {
                    toast.error(data.error || (data as any).message || 'Payment verification temporarily unavailable. Your order is saved — please contact support@italostudy.com');
                } else {
                    toast.error(data.error || 'Payment verification failed. Contact support@italostudy.com');
                }
                console.error('❌ Verification failed:', data.error);
                throw new Error(data.error || 'Payment verification failed');
            }

            console.log('🎉 Payment Successful! Plan Updated:', {
                plan: data.plan,
                tier: data.tier
            });

            toast.success(`Payment successful! Upgraded to ${data.plan.toUpperCase()}`);

            // Trigger confetti animation globally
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

            // Redirect cleanly across Desktop Web, Mobile Web (/mobile/dashboard), and Native APK HashRouter
            setTimeout(() => {
                onClose();
                navigate('/dashboard?upgraded=1', { replace: true });
            }, 1800);
        } catch (err: any) {
            console.error('Payment verification error:', err);
            toast.error(err?.message || 'Payment verification failed');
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

            // 1. Get the Gateway Plan ID for Dodo Subscriptions
            const plan = config?.plans.find(p => p.id === planId);
            const matchedCycle = findMatchingCycle(plan);
            
            let gatewayPlanId = matchedCycle?.dodoId ?? null;
            if (targetCurrency === 'PKR' && matchedCycle?.dodoPkrId) {
                gatewayPlanId = matchedCycle.dodoPkrId;
            } else if (targetCurrency === 'BDT' && matchedCycle?.dodoBdtId) {
                gatewayPlanId = matchedCycle.dodoBdtId;
            }

            if (!gatewayPlanId) {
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
                couponCode: discount ? couponCode : undefined
            });

            if (edgeError) throw new Error('Payment server unavailable. Please try again or contact support@italostudy.com');
            if (edgeData?.error) throw new Error(edgeData.error);
            if (!edgeData?.checkout_url) throw new Error('Invalid session response from Payment Server');

            const { checkout_url } = edgeData;
            const environment = import.meta.env.VITE_DODO_ENVIRONMENT || 'test';

            // 4. Open Dodo Overlay — payment happens inside a modal on this page
            DodoPayments.Initialize({
                mode: environment === 'live_mode' ? 'live' : 'test',
                displayType: 'overlay',
                onEvent: (event: any) => {
                    console.log('Dodo overlay event:', event.event_type);
                    switch (event.event_type) {
                        case 'checkout.opened':
                            setIsProcessing(false);
                            break;

                        case 'checkout.redirect':
                            // Payment complete — Dodo will redirect; intercept and show our callback page
                            try {
                                sessionStorage.removeItem('italostudy_onboarding_in_progress');
                                localStorage.removeItem('italostudy_auth_profile_v1');
                            } catch { /* ignore */ }
                            DodoPayments.Checkout.close();
                            onClose();
                            navigate(`/payment/callback?order_id=${transactionId}`, { replace: true });
                            break;

                        case 'checkout.closed':
                            setIsProcessing(false);
                            toast.info('Payment window closed.');
                            break;

                        case 'checkout.error':
                            setIsProcessing(false);
                            toast.error(event.data?.message || 'Checkout error. Please try again.');
                            break;

                        case 'checkout.link_expired':
                            setIsProcessing(false);
                            toast.error('This checkout session has expired. Please try again.');
                            break;
                    }
                },
            });

            await DodoPayments.Checkout.open({
                checkoutUrl: checkout_url,
                options: {
                    showTimer: true,
                    showSecurityBadge: true,
                    themeConfig: {
                        light: {
                            bgPrimary: '#FFFFFF',
                            bgSecondary: '#F9FAFB',
                            buttonPrimary: '#4F46E5',
                            buttonPrimaryHover: '#4338CA',
                            buttonTextPrimary: '#FFFFFF',
                            textPrimary: '#1E293B',
                            textSecondary: '#64748B',
                        },
                        radius: '12px',
                    },
                },
            });

        } catch (err: any) {
            console.error('Dodo Payments error:', err);
            toast.error(err?.message || 'Failed to initialize Dodo Payments');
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
                    verifyPayment(transactionId, result.paymentDetails.paymentId || 'CSHF_' + transactionId);
                }
            });

        } catch (err: any) {
            console.error('Cashfree error:', err);
            toast.error(err?.message || 'Failed to initialize Cashfree. Please try again or contact support@italostudy.com');
            setIsProcessing(false);
        }
    };

    const handleCashfreeSimulation = (txnId: string) => {
        toast.warning('Simulation Mode: Using dev-fallback as Edge Function is not deployed.');
        setIsProcessing(true);
        setTimeout(async () => {
            const confirmed = window.confirm("SIMULATION: Do you want to simulate a successful Cashfree payment?");
            if (confirmed) {
                await verifyPayment(txnId, 'SIM_CSHF_' + Math.random().toString(36).substr(2, 9));
            } else {
                setIsProcessing(false);
                toast.error('Simulation payment cancelled');
            }
        }, 1500);
    };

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
                            <button type="button" className="hub-close" aria-label="Close" onClick={onClose}>
                                <svg viewBox="0 0 16 16">
                                    <path d="M4 4l8 8M12 4l-8 8" />
                                </svg>
                            </button>
                        </div>

                        <div className="hub-cv">
                            {/* Left: Order summary + benefits */}
                            <div className="hub-cv-left">
                                <div className="hub-order-card">
                                    <span className="hub-best">BEST VALUE</span>
                                    <div className="hub-orow">
                                        <div className="hub-oicon">
                                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                                <circle cx="12" cy="12" r="9" />
                                                <path d="M12 6v12M6 12h12" />
                                            </svg>
                                        </div>
                                        <div className="min-w-0">
                                            <div className="hub-oname">{planName}</div>
                                            <div className="hub-odesc">All premium features. Everywhere.</div>
                                            <span className="hub-obill">Billed {getDurationLabel()}</span>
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
                                            <b>Cancel anytime</b>, no questions asked
                                        </span>
                                    </li>
                                </ul>
                            </div>

                            {/* Right: Coupon & Payment */}
                            <div className="hub-cv-right">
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
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
