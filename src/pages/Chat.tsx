import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { 
  Loader2, 
  AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { usePlanAccess } from '@/hooks/usePlanAccess';

const SSO_SESSION_KEY_PREFIX = 'doubtster_sso_session_';

export default function Chat() {
  const { user } = useAuth();
  const { hasPremiumAccess } = usePlanAccess();

  const currentSsoKey = `${SSO_SESSION_KEY_PREFIX}${user?.id || 'anon'}_${hasPremiumAccess ? 'global' : 'std'}`;
  const isSsoCached = typeof window !== 'undefined' && sessionStorage.getItem(currentSsoKey) === '1';

  const [iframeUrl, setIframeUrl] = useState<string | null>(() => {
    return isSsoCached ? 'https://app.doubtster.com/chat?embed=1' : null;
  });
  const [isLoadingSso, setIsLoadingSso] = useState<boolean>(!isSsoCached);
  const [iframeLoading, setIframeLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Trigger sync on tab focus or visibility change
  useEffect(() => {
    const notifyIframeSync = () => {
      try {
        if (iframeRef.current && iframeRef.current.contentWindow) {
          iframeRef.current.contentWindow.postMessage({ type: 'DOUBTSTER_TAB_FOCUSED' }, '*');
        }
      } catch (err) {}
    };

    const handleFocus = () => notifyIframeSync();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        notifyIframeSync();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    // Initial sync check after mount
    const t = setTimeout(notifyIframeSync, 1000);

    return () => {
      clearTimeout(t);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Initialize Doubtster Single Sign-On session
  useEffect(() => {
    let isMounted = true;

    async function initDoubtsterSSO() {
      // If already authenticated during this tab session with the exact same plan, skip redundant edge function call
      if (reloadKey === 0 && typeof window !== 'undefined' && sessionStorage.getItem(currentSsoKey) === '1') {
        if (isMounted) {
          setIframeUrl('https://app.doubtster.com/chat?embed=1');
          setIsLoadingSso(false);
        }
        return;
      }

      try {
        setIsLoadingSso(true);
        setIframeLoading(true);

        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          // Guest or unauthenticated fallback
          if (isMounted) {
            setIframeUrl('https://app.doubtster.com/login?embed=1');
            setIsLoadingSso(false);
          }
          return;
        }

        // Call Doubtster SSO Edge Function to sign partner JWT with student credits
        const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/doubtster-sso`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ embed: true })
        });

        if (response.ok) {
          const result = await response.json();
          if (result.redirect_url && isMounted) {
            try {
              sessionStorage.setItem(currentSsoKey, '1');
            } catch {}
            setIframeUrl(result.redirect_url);
            return;
          }
        }

        // Safe fallback to direct Doubtster app
        if (isMounted) {
          try {
            sessionStorage.setItem(currentSsoKey, '1');
          } catch {}
          setIframeUrl('https://app.doubtster.com/chat?embed=1');
        }
      } catch (err) {
        console.error('Doubtster SSO initialization error:', err);
        if (isMounted) {
          setIframeUrl('https://app.doubtster.com/chat?embed=1');
        }
      } finally {
        if (isMounted) {
          setIsLoadingSso(false);
        }
      }
    }

    initDoubtsterSSO();

    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  const handleRefresh = () => {
    try {
      sessionStorage.removeItem(currentSsoKey);
    } catch {}
    setIframeLoading(true);
    setReloadKey((prev) => prev + 1);
  };

  return (
    <div className="relative flex-1 w-full h-[calc(100dvh-56px)] md:h-[calc(100vh-56px)] bg-background overflow-hidden">
      {/* Loading Overlay */}
      {(isLoadingSso || iframeLoading) && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/90 backdrop-blur-sm p-4 text-center">
          <div className="relative mb-4">
            <img 
              src="/doubtster-icon.svg" 
              alt="Doubtster" 
              className="w-14 h-14 rounded-2xl object-contain shadow-lg shadow-blue-500/25 animate-pulse" 
            />
            <div className="absolute -inset-1 rounded-2xl bg-blue-500/20 animate-ping -z-10" />
          </div>

          <h3 className="text-base font-semibold text-foreground mb-1">
            {isLoadingSso ? "Authenticating with Doubtster..." : "Loading Doubtster AI..."}
          </h3>
          <p className="text-xs text-muted-foreground max-w-sm mb-4">
            {hasPremiumAccess 
              ? "Connecting your ItaloStudy Elite plan with 10 free AI doubt solver credits."
              : "Launching your official AI study partner."}
          </p>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>Please wait a moment</span>
          </div>
        </div>
      )}

      {/* The Real Doubtster Application */}
      {iframeUrl ? (
        <iframe
          ref={iframeRef}
          key={`${reloadKey}-${iframeUrl}`}
          src={iframeUrl}
          title="Doubtster AI Application"
          className="w-full h-full border-0 bg-background"
          allow="clipboard-write; camera; microphone; fullscreen; display-capture"
          loading="eager"
          onLoad={() => setIframeLoading(false)}
        />
      ) : (
        <div className="flex flex-col items-center justify-center h-full text-center p-6">
          <AlertCircle className="w-10 h-10 text-destructive mb-3" />
          <h3 className="text-base font-bold text-foreground mb-1">Unable to load Doubtster</h3>
          <p className="text-xs text-muted-foreground mb-4">
            Could not establish connection to app.doubtster.com.
          </p>
          <Button onClick={handleRefresh} size="sm">Try Again</Button>
        </div>
      )}
    </div>
  );
}
