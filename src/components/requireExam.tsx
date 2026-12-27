import type { ComponentType } from 'react';
import { useLocation } from 'react-router-dom';
import { useExam } from '@/context/ExamContext';
import { getSkeletonForPath } from '@/lib/skeletons';
import MobileLayout from '@/mobile/components/MobileLayout';

/** For mobile pages that read the active exam as they render: shows the page's outline until it has loaded. */
export function requireExam<P extends object>(Page: ComponentType<P>) {
    return function PageWithExam(props: P) {
        const { activeExam } = useExam();
        const { pathname } = useLocation();
        if (activeExam) return <Page {...props} />;
        return <MobileLayout isLoading>{getSkeletonForPath(pathname)}</MobileLayout>;
    };
}
