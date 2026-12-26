import type { ComponentType } from 'react';
import { useExam } from '@/context/ExamContext';
import { ConnectingScreen } from '@/components/ConnectingScreen';

/** For pages that read the active exam as they render: waits until it has loaded. */
export function requireExam<P extends object>(Page: ComponentType<P>) {
    return function PageWithExam(props: P) {
        const { activeExam } = useExam();
        return activeExam ? <Page {...props} /> : <ConnectingScreen />;
    };
}
