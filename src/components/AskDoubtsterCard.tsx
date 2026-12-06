import React from 'react';
import { motion } from 'framer-motion';
import { openDoubtsterIntro } from '@/lib/doubtster';

interface AskDoubtsterCardProps {
    className?: string;
    onClick?: () => void;
}

export function AskDoubtsterCard({ className = '', onClick }: AskDoubtsterCardProps) {
    const handleClick = () => {
        if (onClick) {
            onClick();
            return;
        }

        openDoubtsterIntro();
    };

    return (
        <motion.div
            onClick={handleClick}
            whileHover={{ y: -3, scale: 1.012 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className={`relative overflow-hidden bg-gradient-to-br from-[#F4F8FE] via-[#F8FAFF] to-[#EDF4FF] dark:from-blue-950/40 dark:via-slate-900 dark:to-indigo-950/30 rounded-[22px] border border-[#D5E5FC] dark:border-blue-800/60 p-5 shadow-xs hover:shadow-lg hover:border-blue-400 dark:hover:border-blue-500 transition-all cursor-pointer group select-none ${className}`}
        >
            {/* Ambient Animated Radial Glow */}
            <motion.div
                animate={{
                    opacity: [0.35, 0.7, 0.35],
                    scale: [1, 1.15, 1],
                }}
                transition={{
                    duration: 3.5,
                    repeat: Infinity,
                    ease: "easeInOut"
                }}
                className="absolute -right-8 -top-8 w-32 h-32 bg-gradient-to-br from-blue-400/20 to-indigo-400/10 rounded-full blur-2xl pointer-events-none"
            />

            {/* Shimmer Light Reflection Sweep */}
            <motion.div
                animate={{
                    x: ['-100%', '200%'],
                }}
                transition={{
                    duration: 4,
                    repeat: Infinity,
                    repeatDelay: 2.5,
                    ease: "easeInOut"
                }}
                className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/40 dark:via-white/10 to-transparent skew-x-12 pointer-events-none"
            />

            {/* Header: Doubtster Real Icon + Title + NEW Badge */}
            <div className="flex items-center justify-between mb-3 relative z-10">
                <div className="flex items-center gap-3">
                    {/* Doubtster Real Icon with Subtle Floating Pulse */}
                    <motion.div
                        animate={{
                            y: [0, -2, 0],
                            rotate: [0, -1, 1, 0],
                        }}
                        transition={{
                            duration: 3.2,
                            repeat: Infinity,
                            ease: "easeInOut"
                        }}
                        className="w-11 h-11 rounded-2xl p-0.5 shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                    >
                        <img
                            src="/doubtster-icon.svg"
                            alt="Doubtster"
                            className="w-full h-full object-contain rounded-xl drop-shadow-xs"
                        />
                    </motion.div>

                    <h4 className="text-[17px] sm:text-lg font-black text-slate-900 dark:text-white tracking-tight leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                        Ask Doubtster
                    </h4>
                </div>

                {/* Animated COMING SOON Pill Badge */}
                <div className="flex items-center gap-1.5 bg-[#E8F1FE] dark:bg-blue-900/40 text-[#1D63ED] dark:text-blue-300 border border-blue-200/70 dark:border-blue-700/50 px-2.5 py-1 rounded-full shadow-2xs shrink-0">
                    <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-500 opacity-75" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-600" />
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider leading-none whitespace-nowrap">
                        COMING SOON
                    </span>
                </div>
            </div>

            {/* Subtitle / Description Text */}
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 font-normal leading-relaxed relative z-10">
                Stuck on a question? Get a step-by-step answer or a short video, right here.
            </p>
        </motion.div>
    );
}

export default AskDoubtsterCard;

