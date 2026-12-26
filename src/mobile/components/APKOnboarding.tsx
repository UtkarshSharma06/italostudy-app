import { Preferences } from '@capacitor/preferences';

interface APKOnboardingProps {
    onComplete: () => void;
}

const OPTIONS = [
    { letter: 'A', text: '12 m/s' },
    { letter: 'B', text: '15 m/s', picked: true },
    { letter: 'C', text: '18 m/s' },
];

/** First screen after installing the app. */
export const APKOnboarding = ({ onComplete }: APKOnboardingProps) => {
    const handleStart = async () => {
        await Preferences.set({ key: 'onboarding_completed', value: 'true' });
        onComplete();
    };

    return (
        <div className="fixed inset-0 z-[100] flex flex-col overflow-y-auto bg-[#6b2fe0] text-white">
            <img src="/logo.webp" alt="ItaloStudy" className="mx-7 mt-8 h-7 w-auto self-start brightness-0 invert" />

            <div className="flex flex-1 items-center px-7 pt-8">
                {/* A question from the exam simulator */}
                <div className="w-full max-w-sm rounded-[28px] bg-white p-5 text-[#16161a] shadow-[0_24px_48px_-16px_rgba(20,0,70,0.55)]">
                    <div className="flex items-center justify-between text-sm font-semibold">
                        <span>Question 7 of 50</span>
                        <span className="tabular-nums text-[#6b2fe0]">08:42 left</span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#ece6fb]">
                        <div className="h-full w-[14%] rounded-full bg-[#6b2fe0]" />
                    </div>
                    <p className="mt-5 text-[17px] font-semibold leading-snug">
                        A car travels 450 m in 30 s at constant speed. How fast is it moving?
                    </p>
                    <div className="mt-4 space-y-2">
                        {OPTIONS.map(({ letter, text, picked }) => (
                            <div
                                key={letter}
                                className={`flex items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-[15px] font-medium ${picked ? 'border-[#6b2fe0] bg-[#f4effe]' : 'border-[#ececf1]'}`}
                            >
                                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-bold ${picked ? 'bg-[#6b2fe0] text-white' : 'bg-[#f3f3f6] text-[#5f5f6b]'}`}>
                                    {letter}
                                </span>
                                {text}
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="px-7 pb-8 pt-9">
                <h1 className="text-[32px] font-bold leading-[1.1] tracking-tight [text-wrap:balance]">Practise like it's exam day</h1>
                <p className="mt-3 text-base leading-relaxed text-white/85">
                    Timed questions and full mock exams for <span className="whitespace-nowrap">CEnT-S</span>, IMAT and other Italian university admission tests.
                </p>
                <button
                    type="button"
                    onClick={handleStart}
                    className="mt-7 h-14 w-full rounded-2xl bg-white text-base font-bold text-[#6b2fe0] active:opacity-90"
                >
                    Get started
                </button>
            </div>
        </div>
    );
};
