import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { z } from 'zod';
import { startsWithSignIn } from '@/lib/returning';
import { AuthForm, Closed } from '@/desk/auth';

const emailSchema = z.string().email('Enter a full email address.');
const passwordSchema = z.string().min(6, 'Use at least 6 characters.');

export default function Auth() {
    const [searchParams] = useSearchParams();
    const [isLogin, setIsLogin] = useState(startsWithSignIn);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isForgotPassword, setIsForgotPassword] = useState(false);
    const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
    const [requiresMFA, setRequiresMFA] = useState(false);
    const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
    const [mfaCode, setMfaCode] = useState("");
    const [isVerifying, setIsVerifying] = useState(false);
    const [verifyingEmail, setVerifyingEmail] = useState('');
    const [otpCode, setOtpCode] = useState("");
    const [isVerifyingReset, setIsVerifyingReset] = useState(false);
    const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
    const [resetCode, setResetCode] = useState("");
    const [newPassword, setNewPassword] = useState("");

    const { user, signIn, signUp, signOut, signInWithGoogle, resetPassword, mfa, aal, hasMFA } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [allowRegistrations, setAllowRegistrations] = useState(true);

    // Force Light Mode for Auth Page
    useEffect(() => {
        const root = document.documentElement;
        const wasDark = root.classList.contains('dark');
        
        if (wasDark) {
            root.classList.remove('dark');
            root.style.colorScheme = 'light';
        }

        return () => {
            if (wasDark) {
                root.classList.add('dark');
                root.style.colorScheme = 'dark';
            }
        };
    }, []);

    useEffect(() => {
        const fetchSettings = async () => {
            const { data } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'allow_registrations')
                .maybeSingle();
            if (data) setAllowRegistrations(data.value as boolean);
        };
        fetchSettings();
    }, []);

    useEffect(() => {
        if (searchParams.get('banned') === 'true') {
            toast.error("You can’t sign in", {
                description: "Write to info@italostudy.com.",
                duration: Infinity,
            });
        }
    }, [searchParams]);

    const checkIPStatus = async () => {
        try {
            let ip = null;
            let country = null;

            try {
                // Try localhost-friendly API first
                const geoResponse = await fetch('https://api.country.is/');
                const geoData = await geoResponse.json();
                ip = geoData.ip;
                country = geoData.country; // This is a 2-letter code like 'PK'
            } catch (fallbackError) {
                // Original API as backup (for production)
                const backupResponse = await fetch('https://ipapi.co/json/');
                const backupData = await backupResponse.json();
                ip = backupData.ip;
                country = backupData.country_name;
            }

            if (!ip) return { isBanned: false, ip: null, country: null };

            const { data: isBanned } = await (supabase as any).rpc('check_ip_banned', { check_ip: ip });

            if (isBanned) {
                navigate('/auth?banned=true', { replace: true });
                return { isBanned: true, ip, country };
            }

            return { isBanned: false, ip, country };
        } catch (error) {
            console.error("IP Check Failed", error);
            return { isBanned: false, ip: null, country: null };
        }
    };

    useEffect(() => {
        const handleInitialRedirect = async () => {
            // Don't do anything while loading or if MFA dialog is already shown or updating password
            if (!user || isLoading || requiresMFA || isUpdatingPassword) return;

            // Check if user has MFA enabled and needs to verify
            if (hasMFA && aal !== 'aal2') {
                const { data } = await mfa.listFactors();
                const factor = data?.all?.find((f: any) => f.factor_type === 'totp' && f.status === 'verified');
                if (factor) {
                    setMfaFactorId(factor.id);
                    setRequiresMFA(true);
                    return; // Stop here, don't navigate
                }
            }

            // ── External return_url (e.g. back to italostudy.com/resources/slug) ──
            // This is set by public-seo pages that gate content behind login.
            // Only allow redirects to trusted italostudy.com domains.
            const returnUrl = searchParams.get('return_url');
            if (returnUrl) {
                try {
                    const parsed = new URL(returnUrl);
                    const isTrusted = parsed.hostname === 'italostudy.com' ||
                                      parsed.hostname.endsWith('.italostudy.com');
                    if (isTrusted) {
                        window.location.href = returnUrl;
                        return;
                    }
                } catch { /* invalid URL — fall through to default */ }
            }

            // Only navigate if MFA is not required or already verified
            const storeRedirect = sessionStorage.getItem('post_login_redirect');
            const from = (location.state as any)?.from?.pathname || storeRedirect || '/dashboard';
            
            // If we are using the store redirect, clear it now
            if (storeRedirect && !(location.state as any)?.from?.pathname) {
                sessionStorage.removeItem('post_login_redirect');
            }

            console.log(`Auth check: redirecting to ${from}`);
            navigate(from);
        };

        handleInitialRedirect();
    }, [user, navigate, isLoading, requiresMFA, isUpdatingPassword, aal, hasMFA, location.state, searchParams]);

    const validateForm = () => {
        const newErrors: { email?: string; password?: string } = {};

        try {
            emailSchema.parse(email);
        } catch (e) {
            if (e instanceof z.ZodError) newErrors.email = e.errors[0].message;
        }

        try {
            passwordSchema.parse(password);
        } catch (e) {
            if (e instanceof z.ZodError) newErrors.password = e.errors[0].message;
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            emailSchema.parse(email);
        } catch (e) {
            if (e instanceof z.ZodError) {
                setErrors({ email: e.errors[0].message });
                return;
            }
        }

        setIsLoading(true);
        try {
            const { error } = await resetPassword(email);
            if (!error) {
                toast.success('Code sent');
                setIsForgotPassword(false);
                setIsVerifyingReset(true);
            } else {
                toast.error(error.message);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateForm()) return;

        setIsLoading(true);

        try {
            const { isBanned, ip, country } = await checkIPStatus();
            if (isBanned) return;

            if (isLogin) {
                const { data, error } = await signIn(email, password);
                if (error) {
                    toast.error(error.message === 'Invalid login credentials' ? 'That email and password don’t match.' : error.message);
                } else {
                    const session = data?.session;
                    if (session) {
                        const currentAAL = session.authenticator_assurance_level;
                        const { data: factorsData } = await mfa.listFactors();
                        const totpFactor = factorsData?.all?.find((f: any) => f.factor_type === 'totp' && f.status === 'verified');

                        if (totpFactor && currentAAL !== 'aal2') {
                            setMfaFactorId(totpFactor.id);
                            setRequiresMFA(true);
                            setIsLoading(false);
                            return;
                        }
                    }
                    toast.success('Welcome back');
                    const storeRedirect = sessionStorage.getItem('post_login_redirect');
                    const from = (location.state as any)?.from?.pathname || storeRedirect || '/dashboard';
                    
                    if (storeRedirect && !(location.state as any)?.from?.pathname) {
                        sessionStorage.removeItem('post_login_redirect');
                    }

                    navigate(from);
                }
            } else {
                if (!allowRegistrations) {
                    toast.error("New accounts are paused right now. Please try again later.");
                    setIsLoading(false);
                    return;
                }
                const { data, error } = await signUp(email, password, displayName);
                // Supabase answers "success" with no identities when the email is already taken, and sends no code.
                if (error?.message.includes('already registered') || data?.user?.identities?.length === 0) {
                    setIsLogin(true);
                    toast.info('You already have an account with this email. Sign in with it here.');
                } else if (error) {
                    toast.error(error.message);
                } else {
                    if (data.session?.user && ip) {
                        await (supabase as any)
                            .from('profiles')
                            .update({ last_ip: ip, country: country })
                            .eq('id', data.session.user.id);
                    }
                    const from = (location.state as any)?.from?.pathname;
                    if (from && from !== '/dashboard') sessionStorage.setItem('onboarding_redirect', from);

                    toast.success('Account created');
                    if (!data.session) {
                        setVerifyingEmail(email);
                        setIsVerifying(true);
                    } else {
                        navigate('/onboarding');
                    }
                }
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (otpCode.length !== 6) return;
        setIsLoading(true);

        try {
            const { error } = await supabase.auth.verifyOtp({
                email: verifyingEmail || email,
                token: otpCode,
                type: 'signup'
            });

            if (error) {
                toast.error(error.message);
            } else {
                toast.success('Email confirmed');
                navigate('/onboarding');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyResetOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        if (resetCode.length !== 6) return;
        setIsLoading(true);

        try {
            const { error } = await supabase.auth.verifyOtp({
                email,
                token: resetCode,
                type: 'recovery'
            });

            if (error) {
                toast.error('That code didn’t work', { description: error.message });
            } else {
                toast.success('Code confirmed');
                setIsVerifyingReset(false);
                setIsUpdatingPassword(true);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            passwordSchema.parse(newPassword);
        } catch (e) {
            if (e instanceof z.ZodError) {
                setErrors({ password: e.errors[0].message });
                return;
            }
        }
        setIsLoading(true);

        try {
            const { error } = await supabase.auth.updateUser({ password: newPassword });

            if (error) {
                toast.error('The password wasn’t saved', { description: error.message });
            } else {
                toast.success('Password saved');
                navigate('/dashboard', { replace: true });
            }
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleSignIn = async () => {
        setIsLoading(true);
        try {
            const storeRedirect = sessionStorage.getItem('post_login_redirect');
            const from = (location.state as any)?.from?.pathname || storeRedirect || '/dashboard';
            
            if (from && from !== '/dashboard') sessionStorage.setItem('onboarding_redirect', from);
            // FIX: Always redirect OAuth back to /auth, NOT /dashboard.
            // The /dashboard route has a <Navigate to="/" replace /> which fires synchronously
            // during render and strips the PKCE ?code= param from the URL before
            // Supabase's getSession() useEffect can read it — causing a permanent auth loop.
            // Redirecting to /auth keeps the page stable so Supabase can exchange the code.
            const redirectUrl = `${window.location.origin}/auth`;
            const { error } = await signInWithGoogle(redirectUrl);
            if (error) throw error;
        } catch (error: any) {
            toast.error(error.message);
            setIsLoading(false);
        }
    };

    const handleMFAVerify = async () => {
        if (!mfaFactorId || mfaCode.length !== 6) return;
        setIsLoading(true);
        try {
            const { error } = await mfa.challengeAndVerify(mfaFactorId, mfaCode);
            if (error) {
                toast.error('That code didn’t work. Try the newest one.');
            } else {
                toast.success('Welcome back');
                setRequiresMFA(false);
                const storeRedirect = sessionStorage.getItem('post_login_redirect');
                const from = (location.state as any)?.from?.pathname || storeRedirect || '/dashboard';
                
                if (storeRedirect && !(location.state as any)?.from?.pathname) {
                    sessionStorage.removeItem('post_login_redirect');
                }

                navigate(from);
            }
        } finally {
            setIsLoading(false);
        }
    };

    // --- Banned/Deleted View ---
    const isBanned = searchParams.get('banned') === 'true';
    const isDeleted = searchParams.get('deleted') === 'true';

    if (isBanned || isDeleted) return <Closed deleted={isDeleted} onHome={() => { navigate('/'); window.location.reload(); }} />;

    const view = requiresMFA ? 'mfa' : isUpdatingPassword ? 'new' : isVerifyingReset ? 'reset' : isVerifying ? 'verify' : isForgotPassword ? 'forgot' : isLogin ? 'in' : 'up';
    const go = (v: 'in' | 'up' | 'forgot') => {
        setRequiresMFA(false); setIsVerifyingReset(false); setIsVerifying(false); setErrors({});
        setIsForgotPassword(v === 'forgot');
        setIsLogin(v !== 'up');
    };
    const [code, setCode] = view === 'mfa' ? [mfaCode, setMfaCode] : view === 'reset' ? [resetCode, setResetCode] : [otpCode, setOtpCode];
    const sentTo = view === 'verify' ? verifyingEmail || email : email;

    return (
        <AuthForm
            view={view} go={go} busy={isLoading} closed={!allowRegistrations} name={displayName} setName={setDisplayName} email={email} setEmail={setEmail}
            password={view === 'new' ? newPassword : password} setPassword={view === 'new' ? setNewPassword : setPassword} errors={errors} code={code} setCode={setCode} sentTo={sentTo}
            onAgain={async () => {
                const { error } = view === 'verify' ? await supabase.auth.resend({ type: 'signup', email: sentTo }) : await resetPassword(sentTo);
                if (error) toast.error(error.message);
            }}
            onGoogle={handleGoogleSignIn}
            onSubmit={view === 'mfa' ? (e) => { e.preventDefault(); handleMFAVerify(); } : view === 'new' ? handleUpdatePassword : view === 'reset' ? handleVerifyResetOtp : view === 'verify' ? handleVerifyOtp : view === 'forgot' ? handleResetPassword : handleSubmit}
        />
    );
}
