import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import ChatInterface from "@/components/chat/ChatInterface";
import { useAuth } from "@/lib/auth";
import { Empty, Page } from "@/desk/kit";
import { supabase } from "@/integrations/supabase/client";

export default function Community() {
    const [activeCommunityId, setActiveCommunityId] = useState<string | null>(null);
    const { profile } = useAuth();
    const [isGlobalEnabled, setIsGlobalEnabled] = useState<boolean | null>(null);

    useEffect(() => {
        const loadGeneralCommunity = async () => {
            const { data } = await (supabase as any)
                .from('communities')
                .select('id')
                .order('created_at', { ascending: true })
                .limit(1)
                .maybeSingle();

            if (data) {
                setActiveCommunityId(data.id);
            }
        };

        const checkGlobal = async () => {
            const { data } = await supabase
                .from('system_settings')
                .select('value')
                .eq('key', 'enable_community')
                .maybeSingle();
            setIsGlobalEnabled(data?.value !== false);
        };

        checkGlobal();
        loadGeneralCommunity();
    }, []);

    if (isGlobalEnabled === false && profile?.role !== 'admin' && profile?.role !== 'sub_admin') {
        return (
            <Layout>
                <Page><Empty title="The chat is closed for now">We’re working on it. Please come back later.</Empty></Page>
            </Layout>
        );
    }

    if (profile && profile.community_enabled === false) {
        return (
            <Layout>
                <Page><Empty title="You can’t use the chat">An admin has switched it off for your account. Write to info@italostudy.com if you think that’s a mistake.</Empty></Page>
            </Layout>
        );
    }

    if (!activeCommunityId) {
        return (
            <Layout isLoading={true}>
                <div />
            </Layout>
        );
    }

    return (
        <Layout>
            <ChatInterface communityId={activeCommunityId} />
        </Layout>
    );
}
