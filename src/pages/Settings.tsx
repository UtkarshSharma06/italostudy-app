import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Layout from '@/components/Layout';
import { ConsultantCode, Details, Password, Settings as DeskSettings, TwoStep } from '@/desk/account';
import { day, Loading } from '@/desk/kit';
import { examShort } from '@/desk/shop';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { useToast } from '@/hooks/use-toast';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
    User,
    Lock,
    Save,
    Loader2,
    CreditCard,
    GraduationCap,
    ShieldCheck,
    Key,
    Smartphone,
    Globe,
    X,
    ChevronRight,
    Camera,
    Check,
    Brain,
    Zap,
    Sparkles,
    MessageSquare,
    Crown,
    RotateCcw,
    BookOpen,
    AlertTriangle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command";
import { countries } from '@/lib/countries';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter
} from "@/components/ui/dialog";
import {
    InputOTP,
    InputOTPGroup,
    InputOTPSlot,
} from "@/components/ui/input-otp";
import { ImageCropper } from '@/components/ui/ImageCropper';
import MFAGuide from '../components/MFAGuide';
import { format } from 'date-fns';
import { usePricing } from '@/context/PricingContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useTranslation } from 'react-i18next';
import { getOptimizedImageUrl } from '@/lib/image-optimizer';
import { useExam } from '@/context/ExamContext';

export default function Settings() {
    const { user, profile, refreshProfile, signOut } = useAuth() as any;
    const { config } = usePricing();
    const { activeExam } = useExam();
    const isGoogleUser = user?.app_metadata?.provider === 'google';
    const navigate = useNavigate();
    const { toast } = useToast();
    const { formatPrice } = useCurrency();
    const { t, i18n } = useTranslation();
    const [loading, setLoading] = useState(false);
    const [hasError, setHasError] = useState(false);

    // Form States
    const [displayName, setDisplayName] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [accessCode, setAccessCode] = useState("");
    const [isActivating, setIsActivating] = useState(false);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [phoneNumber, setPhoneNumber] = useState("");
    const [countryDial, setCountryDial] = useState("+39");
    const [countryCode, setCountryCode] = useState("it");
    const [phoneLimit, setPhoneLimit] = useState(10);
    const [openCountryPopup, setOpenCountryPopup] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    // Image Cropper State
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [isCropperOpen, setIsCropperOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // UI View State
    const [activeSection, setActiveSection] = useState<'main' | 'profile' | 'security' | 'subscription' | 'consultant' | 'mfa' | 'language'>('main');

    // MFA States
    const { mfa } = useAuth();
    const [factors, setFactors] = useState<any[]>([]);
    const [isMFAEnabled, setIsMFAEnabled] = useState(false);
    const [isEnrollDialogOpen, setIsEnrollDialogOpen] = useState(false);
    const [enrollmentData, setEnrollmentData] = useState<any>(null);
    const [verificationCode, setVerificationCode] = useState("");
    const [isVerifyingMFA, setIsVerifyingMFA] = useState(false);
    const [isMFAGuideOpen, setIsMFAGuideOpen] = useState(false);
    const [mfaPurpose, setMfaPurpose] = useState<'enroll' | 'unenroll'>('enroll');
    const [unenrollFactorId, setUnenrollFactorId] = useState<string | null>(null);
    const [isMembershipDialogOpen, setIsMembershipDialogOpen] = useState(false);
    const [isResettingAll, setIsResettingAll] = useState(false);
    const [isResettingWrong, setIsResettingWrong] = useState(false);
    const [showResetConfirm, setShowResetConfirm] = useState<'all' | 'wrong' | null>(null);
    const [resetSubject, setResetSubject] = useState<string>('all');

    const subjectOptions = activeExam?.sections?.map((s: any) => s.name) || [];

    const handleResetAllQuestions = async () => {
        if (!user) return;
        setIsResettingAll(true);
        try {
            let query = (supabase as any)
                .from('user_practice_responses')
                .delete()
                .eq('user_id', user.id);
            if (resetSubject !== 'all') query = query.eq('subject', resetSubject);
            if (activeExam?.id) query = query.eq('exam_type', activeExam.id);
            const { error } = await query;
            if (error) throw error;
            const label = resetSubject === 'all' ? 'all subjects' : resetSubject;
            toast({ title: 'Questions refilled', description: `Every question in ${label} is back.` });
        } catch (e) {
            toast({ title: 'Reset failed', description: 'Something went wrong. Please try again.', variant: 'destructive' });
        } finally {
            setIsResettingAll(false);
            setShowResetConfirm(null);
        }
    };

    const handleResetWrongQuestions = async () => {
        if (!user) return;
        setIsResettingWrong(true);
        try {
            let query = (supabase as any)
                .from('user_practice_responses')
                .delete()
                .eq('user_id', user.id)
                .eq('is_correct', false);
            if (resetSubject !== 'all') query = query.eq('subject', resetSubject);
            if (activeExam?.id) query = query.eq('exam_type', activeExam.id);
            const { error } = await query;
            if (error) throw error;
            const label = resetSubject === 'all' ? 'all subjects' : resetSubject;
            toast({ title: 'Questions refilled', description: `Wrong and skipped questions in ${label} are back.` });
        } catch (e) {
            toast({ title: 'Reset failed', description: 'Something went wrong. Please try again.', variant: 'destructive' });
        } finally {
            setIsResettingWrong(false);
            setShowResetConfirm(null);
        }
    };
    const location = useLocation();

    useEffect(() => {
        if (location.state?.section) {
            setActiveSection(location.state.section);
            // Clear state after reading
            window.history.replaceState({}, document.title);
        }
    }, [location]);

    useEffect(() => {
        if (profile) {
            setDisplayName(profile.display_name || "");
            setUsername(profile.username || "");

            // Parse phone number
            const fullPhone = profile.phone_number || "";
            if (fullPhone) {
                // Find matching dial code (longest first to avoid overlapping like +1 and +123)
                const sortedCountries = [...countries].sort((a, b) => b.dial.length - a.dial.length);
                const matched = sortedCountries.find(c => fullPhone.startsWith(c.dial));
                if (matched) {
                    setCountryDial(matched.dial);
                    setCountryCode(matched.code.toLowerCase());
                    setPhoneLimit(matched.len || 10);
                    setPhoneNumber(fullPhone.slice(matched.dial.length).trim());
                } else {
                    setPhoneNumber(fullPhone);
                }
            } else {
                setPhoneNumber("");
            }

            setAvatarUrl(profile.avatar_url || null);
            fetchMFAFactors();
        }
    }, [profile]);

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = () => {
                setSelectedImage(reader.result as string);
                setIsCropperOpen(true);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleCropComplete = async (croppedBlob: Blob) => {
        setIsCropperOpen(false);
        setIsUploading(true);
        try {
            const fileName = `${user.id}_avatar_${Date.now()}.jpg`;
            const file = new File([croppedBlob], fileName, { type: 'image/jpeg' });

            // Upload to Cloudinary instead of Supabase Storage
            const result = await uploadToCloudinary(file, 'avatars');
            const publicUrl = result.secure_url;

            setAvatarUrl(publicUrl);

            const { error: updateError } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl })
                .eq('id', user.id);

            if (updateError) throw updateError;

            toast({ title: "Photo saved" });
        } catch (error: any) {
            toast({ title: "Upload Failed", description: error.message, variant: "destructive" });
        } finally {
            setIsUploading(false);
            setSelectedImage(null);
        }
    };

    const handleUpdateProfile = async () => {
        setLoading(true);
        try {
            // 1. Update Username if changed (Secure RPC)
            if (username && username !== profile?.username) {
                const { error: usernameError } = await supabase.rpc('update_username', { new_username: username });
                if (usernameError) throw new Error(usernameError.message);
            }

            // 2. Update Display Name and Phone (Standard Update)
            const fullPhone = `${countryDial}${phoneNumber.trim()}`;
            if (displayName !== profile?.display_name || fullPhone !== profile?.phone_number) {
                const { error: profileError } = await supabase
                    .from('profiles')
                    .update({
                        display_name: displayName,
                        phone_number: fullPhone,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', user.id);
                if (profileError) throw profileError;
            }

            // 3. Update Password if provided
            if (!isGoogleUser && password) {
                if (password !== confirmPassword) throw new Error("Passwords do not match");
                const { error: pwError } = await supabase.auth.updateUser({ password: password });
                if (pwError) throw pwError;
                setPassword("");
                setConfirmPassword("");
            }

            toast({ title: "Saved" });
            refreshProfile(); // Refresh context to show new data
            setActiveSection('main');
        } catch (error: any) {
            toast({
                title: "Update Failed",
                description: error.message.includes('already taken') ? 'Username is not available.' : error.message,
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    const handleUpdatePlan = async (_planId: string) => {
        // Direct client-side plan updates are strictly forbidden. Redirect to pricing checkout.
        navigate('/pricing');
    };

    const fetchMFAFactors = async () => {
        const { data, error } = await mfa.listFactors();
        if (error) {
            console.error("Error listing MFA factors:", error);
            return;
        }
        setFactors(data.all || []);
        setIsMFAEnabled(data.all?.some((f: any) => f.status === 'verified') || false);
    };

    const handleEnrollMFA = async () => {
        setMfaPurpose('enroll');
        setIsEnrollDialogOpen(true);
        const { data, error } = await mfa.enroll();
        // ... rest of enroll logic

        if (error) {
            if (error.message?.includes("A factor with the family name for user already sett up") || error.code === 'factor_type_not_supported') {
                // If it already exists, refresh the factors and close the dialog
                // The user probably needs to verify the existing one or delete it
                await fetchMFAFactors();
                setIsEnrollDialogOpen(false);
                toast({
                    title: "Action Required",
                    description: "An unverified security factor already exists. Please complete verification or remove it first.",
                    variant: "destructive"
                });
                return;
            }
            toast({ title: "Enrollment Failed", description: error.message, variant: "destructive" });
            setIsEnrollDialogOpen(false);
            return;
        }
        setEnrollmentData(data);
    };

    const handleVerifyExisting = (factor: any) => {
        setMfaPurpose('enroll');
        setEnrollmentData(factor);
        setIsEnrollDialogOpen(true);
    };

    const handleVerifyMFA = async () => {
        if (!enrollmentData || verificationCode.length !== 6) return;
        setIsVerifyingMFA(true);
        try {
            const { error } = await mfa.challengeAndVerify(enrollmentData.id, verificationCode);
            if (error) throw error;

            if (mfaPurpose === 'unenroll' && unenrollFactorId) {
                const { error: unenrollError } = await mfa.unenroll(unenrollFactorId);
                if (unenrollError) throw unenrollError;
                toast({ title: "Two-step sign-in is off" });
            } else {
                toast({ title: "Two-step sign-in is on" });
            }

            setIsEnrollDialogOpen(false);
            setEnrollmentData(null);
            setUnenrollFactorId(null);
            setVerificationCode("");
            fetchMFAFactors();
        } catch (error: any) {
            toast({ title: "Verification Failed", description: error.message, variant: "destructive" });
        } finally {
            setIsVerifyingMFA(false);
        }
    };

    const handleUnenrollMFA = async (factorId: string) => {
        const factor = factors.find(f => f.id === factorId);
        if (!factor) return;


        try {
            // Check current AAL
            const { data: aalData } = await mfa.getAAL();

            // If factor is verified and we are at AAL1, we MUST verify first
            if (factor.status === 'verified' && aalData?.currentLevel === 'aal1') {
                setMfaPurpose('unenroll');
                setUnenrollFactorId(factorId);
                setEnrollmentData(factor);
                setIsEnrollDialogOpen(true);
                toast({
                    title: "One more step",
                    description: "Enter a code from your app to turn it off."
                });
                return;
            }

            const { error } = await mfa.unenroll(factorId);
            if (error) throw error;

            toast({ title: "Two-step sign-in is off" });
            fetchMFAFactors();
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        }
    };

    const handleActivateConsultant = async () => {
        if (!accessCode) return;
        setIsActivating(true);
        try {
            const { data: codeData, error: codeError } = await supabase
                .from('consultant_access_codes')
                .select('*')
                .eq('code', accessCode.toUpperCase().trim())
                .single();

            if (codeError || !codeData) throw new Error("Invalid access code.");
            if (codeData.is_used) throw new Error("This code has already been used.");

            const { error: profileError } = await supabase
                .from('profiles')
                .update({ is_consultant: true })
                .eq('id', user.id);

            if (profileError) throw profileError;

            const { error: updateCodeError } = await supabase
                .from('consultant_access_codes')
                .update({ is_used: true, used_by: user.id })
                .eq('id', codeData.id);

            if (updateCodeError) throw updateCodeError;

            toast({ title: "Consultant account on", description: "The page reloads in a second." });
            setTimeout(() => window.location.reload(), 1500);
        } catch (error: any) {
            toast({ title: "Activation Failed", description: error.message, variant: "destructive" });
        } finally {
            setIsActivating(false);
        }
    };

    if (!profile) return <Layout><Loading /></Layout>;
    const planId = profile.selected_plan;
    const planName = !planId || planId === 'explorer' ? 'Free plan' : config?.plans?.find((p) => p.id === planId)?.name || (planId === 'global_plus' ? 'Global Plus' : 'Global');
    const closeEnroll = () => { setIsEnrollDialogOpen(false); setVerificationCode(''); if (mfaPurpose === 'unenroll') { setUnenrollFactorId(null); setEnrollmentData(null); } };

    return (
        <Layout>
            <DeskSettings part={activeSection} go={setActiveSection} name={displayName} username={username} avatar={avatarUrl ? getOptimizedImageUrl(avatarUrl, 176) : null} exam={activeExam?.name ? examShort(activeExam.name) : undefined} since={profile.created_at}
                planLine={planId && planId !== 'explorer' && profile.subscription_expiry_date ? `${planName}, until ${day(profile.subscription_expiry_date, { day: 'numeric', month: 'long', year: 'numeric' })}` : planName}
                onBilling={() => navigate('/billing')} google={isGoogleUser} mfaOn={isMFAEnabled} consultant={profile.role === 'consultant' || Boolean(profile.is_consultant)}
                onPhoto={() => fileInputRef.current?.click()} uploading={isUploading} onLeave={async () => { await signOut(); navigate('/auth'); }}
                onCopyEmail={() => { navigator.clipboard.writeText('info@italostudy.com'); toast({ title: 'Copied' }); }}
                subjects={subjectOptions} subject={resetSubject} setSubject={setResetSubject} asking={showResetConfirm} ask={setShowResetConfirm} refill={showResetConfirm === 'all' ? handleResetAllQuestions : handleResetWrongQuestions} refilling={isResettingAll || isResettingWrong}
                form={activeSection === 'profile' ? (
                    <Details name={displayName} setName={setDisplayName} username={username} setUsername={setUsername} email={profile.email || user?.email} dial={countryDial} code={countryCode} phone={phoneNumber} busy={loading} onSave={handleUpdateProfile}
                        pickCountry={(c) => { setCountryDial(c.dial); setCountryCode(c.code.toLowerCase()); setPhoneLimit(c.len || 10); setPhoneNumber(''); }} setPhone={(v) => { const val = v.replace(/\D/g, ''); if (val.length <= phoneLimit) setPhoneNumber(val); }} />
                ) : activeSection === 'security' ? <Password google={isGoogleUser} a={password} setA={setPassword} b={confirmPassword} setB={setConfirmPassword} busy={loading} onSave={handleUpdateProfile} />
                    : activeSection === 'mfa' ? <TwoStep factors={factors} on={isMFAEnabled} start={handleEnrollMFA} finish={handleVerifyExisting} remove={handleUnenrollMFA} open={isEnrollDialogOpen} close={closeEnroll} data={enrollmentData} code={verificationCode} setCode={setVerificationCode} verify={handleVerifyMFA} busy={isVerifyingMFA} removing={mfaPurpose === 'unenroll'} />
                        : activeSection === 'consultant' ? <ConsultantCode value={accessCode} onChange={setAccessCode} busy={isActivating} onSave={handleActivateConsultant} /> : null} />
            <input type="file" ref={fileInputRef} onChange={handleFileSelect} className="hidden" accept="image/*" />
            {isCropperOpen && selectedImage && <ImageCropper image={selectedImage} circular={true} onCropComplete={handleCropComplete} onCancel={() => { setIsCropperOpen(false); setSelectedImage(null); }} />}
        </Layout>
    );
}
