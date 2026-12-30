import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import _ from "lodash";
import { Loading } from "@/desk/kit";
import { ApplyForm } from "@/desk/apply";

const STEPS = ['personal', 'address', 'academic', 'tests', 'program', 'review'];

export default function ConciergeApply() {
    const { id } = useParams();
    const { user, profile } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [currentStepId, setCurrentStepId] = useState('personal');
    const [formData, setFormData] = useState<any>({});
    const [completedSteps, setCompletedSteps] = useState<string[]>([]);

    // Check subscription tier and redirect if not Global
    useEffect(() => {
        const checkAccess = async () => {
            if (!user) return;

            // Use context profile if available
            const currentProfile = (profile as any);

            if (currentProfile?.role === 'admin' || currentProfile?.role === 'sub_admin' || currentProfile?.role === 'consultant' || currentProfile?.is_consultant ||
                currentProfile?.subscription_tier === 'global' || currentProfile?.selected_plan === 'global') {
                return;
            }

            try {
                // Need to select is_consultant field
                const { data: freshProfile } = await supabase
                    .from('profiles')
                    .select('subscription_tier, selected_plan, role, is_consultant')
                    .eq('id', user.id)
                    .single();

                if (freshProfile?.role === 'admin' || freshProfile?.role === 'sub_admin' || freshProfile?.role === 'consultant' || freshProfile?.is_consultant ||
                    freshProfile?.subscription_tier === 'global' || freshProfile?.selected_plan === 'global') {
                    return;
                }

                navigate('/apply-university/upgrade');
            } catch (error) {
                console.error('Error checking subscription tier:', error);
            }
        };

        checkAccess();
    }, [user, profile, navigate]);

    // Load application data
    useEffect(() => {
        if (!user || !id) return;

        const loadApplication = async () => {
            try {
                const { data, error } = await supabase
                    .from('admission_applications')
                    .select('*')
                    .eq('id', id)
                    .single();

                if (error) throw error;

                if (data.application_data) {
                    setFormData(data.application_data as any);
                }

                // Determine completed steps based on data presence
                const completed: string[] = [];
                const d = (data.application_data || {}) as any;
                if (d.personal_info && Object.keys(d.personal_info).length > 0) completed.push('personal');
                if (d.address_info && Object.keys(d.address_info).length > 0) completed.push('address');
                if (d.academic_history?.history?.length > 0) completed.push('academic');
                if (d.test_scores && Object.keys(d.test_scores).length > 0) completed.push('tests');
                if (d.program_info && Object.keys(d.program_info).length > 0) completed.push('program');

                setCompletedSteps(completed);

            } catch (error) {
                console.error('Error loading application:', error);
                toast({
                    title: "Your application didn’t load",
                    description: "Check your connection and open it again.",
                    variant: "destructive"
                });
            } finally {
                setIsLoading(false);
            }
        };

        loadApplication();
    }, [user, id]);

    // Autosave functionality
    const saveApplication = useCallback(async (newData: any) => {
        if (!user || !id) return;
        setIsSaving(true);

        try {
            const { error } = await supabase
                .from('admission_applications')
                .update({
                    application_data: newData,
                    updated_at: new Date().toISOString()
                })
                .eq('id', id);

            if (error) throw error;
        } catch (error) {
            console.error('Error saving:', error);
            // toast({
            //     title: "Save Failed",
            //     description: "Could not autosave your progress",
            //     variant: "destructive"
            // });
        } finally {
            setIsSaving(false);
        }
    }, [user, id]);

    // Debounced save
    const debouncedSave = useCallback(
        _.debounce((data) => saveApplication(data), 1000),
        [saveApplication]
    );

    const handleDataChange = (section: string, data: any) => {
        const newFormData = {
            ...formData,
            [section]: data
        };
        setFormData(newFormData);
        debouncedSave(newFormData);
    };

    const validateCurrentStep = (): boolean => {
        const data = formData;

        switch (currentStepId) {
            case 'personal':
                const personal = data.personal_info || {};
                if (!personal.first_name?.trim() || !personal.last_name?.trim() ||
                    !personal.email?.trim() || !personal.phone?.trim() ||
                    !personal.date_of_birth || !personal.nationality?.trim()) {
                    toast({
                        title: "Something is missing",
                        description: "We need your name, date of birth, nationality, email and phone.",
                        variant: "destructive"
                    });
                    return false;
                }
                break;

            case 'address':
                const address = data.address_info || {};
                if (!address.street?.trim() || !address.city?.trim() ||
                    !address.country?.trim() || !address.postal_code?.trim()) {
                    toast({
                        title: "Something is missing",
                        description: "We need the street, city, postal code and country.",
                        variant: "destructive"
                    });
                    return false;
                }
                break;

            case 'academic':
                const academic = data.academic_history || {};
                const history = academic.history || [];
                if (history.length === 0) {
                    toast({
                        title: "Something is missing",
                        description: "Add at least one school.",
                        variant: "destructive"
                    });
                    return false;
                }
                // Check if all entries have required fields
                for (const edu of history) {
                    if (!edu.institution?.trim() || !edu.degree?.trim()) {
                        toast({
                            title: "Something is missing",
                            description: "Every school needs its name and the certificate you got.",
                            variant: "destructive"
                        });
                        return false;
                    }
                }
                break;

            case 'program':
                const program = data.program_info || {};
                if (!program.degree_level?.trim() || !program.major?.trim() ||
                    !program.intake?.trim() || !program.preferred_country?.trim()) {
                    toast({
                        title: "Something is missing",
                        description: "Choose the country, level, start and subject.",
                        variant: "destructive"
                    });
                    return false;
                }
                break;
        }

        return true;
    };

    const handleNext = () => {
        // Validate current step before proceeding
        if (!validateCurrentStep()) {
            return;
        }

        debouncedSave.flush();
        const currentIndex = STEPS.indexOf(currentStepId);
        if (currentIndex < STEPS.length - 1) {
            const nextStep = STEPS[currentIndex + 1];

            // Mark current as complete if it's not already
            if (!completedSteps.includes(currentStepId)) {
                setCompletedSteps([...completedSteps, currentStepId]);
            }

            setCurrentStepId(nextStep);
            window.scrollTo(0, 0);
        } else {
            handleSubmit();
        }
    };

    const handleSubmit = async () => {
        setIsSending(true);
        try {
            const { error } = await supabase
                .from('admission_applications')
                .update({
                    status: 'submitted',
                    updated_at: new Date().toISOString()
                })
                .eq('id', id);

            if (error) throw error;

            toast({
                title: "Your application is sent",
                description: "A consultant reads it and writes to you.",
            });
            navigate('/apply-university');
        } catch (error) {
            toast({
                title: "It wasn’t sent",
                description: "Check your connection and try again.",
                variant: "destructive"
            });
            setIsSending(false);
        }
    };

    if (isLoading) return <div className="dk"><Loading /></div>;

    return (
        <ApplyForm
            steps={STEPS} step={currentStepId} go={setCurrentStepId} done={completedSteps} form={formData} set={handleDataChange}
            next={handleNext} saving={isSaving} sending={isSending}
            leave={() => { debouncedSave.flush(); navigate('/apply-university'); }}
        />
    );
}
