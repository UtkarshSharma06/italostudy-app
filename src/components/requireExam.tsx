import type { ComponentType } from 'react';
import { useLocation } from 'react-router-dom';
import { useExam } from '@/context/ExamContext';
import { ConnectingScreen } from '@/components/ConnectingScreen';
import { APP_UI } from '@/lib/nativeApp';
import { getSkeletonForPath } from '@/lib/skeletons';
import MobileLayout from '@/mobile/components/MobileLayout';

/** For mobile pages that read the active exam as they render: waits until it has loaded. */
export function requireExam<P extends object>(Page: ComponentType<P>) {
    return function PageWithExam(props: P) {
        const { activeExam } = useExam();
        const { pathname } = useLocation();
        if (activeExam) return <Page {...props} />;
        return APP_UI ? <ConnectingScreen /> : <MobileLayout isLoading>{getSkeletonForPath(pathname)}</MobileLayout>;
    };
}
