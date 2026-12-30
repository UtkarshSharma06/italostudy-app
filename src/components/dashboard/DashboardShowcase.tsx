import { usePlanProfile } from '@/hooks/usePlanAccess';
import { APP_UI, IS_NATIVE_APP, PURCHASES_ENABLED } from '@/lib/nativeApp';
import { isDesk } from '@/desk/on';
import { Lessons } from '@/desk/widgets';
import { useEffect, useState, useCallback, memo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { Play, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useEmblaCarousel from 'embla-carousel-react';
import { getOptimizedImageUrl } from '@/lib/image-optimizer';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Strip } from '@/app-ui/widgets';
import LessonPlayer from '@/components/courses/LessonPlayer';
import SecureYouTubePlayer from '@/components/courses/SecureYouTubePlayer';
import { useAuth } from '@/lib/auth';
import { usePricing } from '@/context/PricingContext';
import { getPlanCourseEntitlement } from '@/hooks/useCourseAccess';

interface ShowcaseVideo {
    id: string;
    title: string;
    description: string;
    youtube_video_id: string;
    thumbnail_url: string;
    course_id: string | null;
    is_preview?: boolean; // Dynamically populated
}

export const DashboardShowcase = memo(({ examName, userId }: { examName?: string, userId?: string }) => {
    const { profile } = useAuth() as any;
    const planProfile = usePlanProfile();
    const { config } = usePricing();
    const [videos, setVideos] = useState<ShowcaseVideo[]>([]);
    const [enrolledCourseIds, setEnrolledCourseIds] = useState<Set<string>>(new Set());
    const [isLoading, setIsLoading] = useState(true);
    const [playingVideo, setPlayingVideo] = useState<ShowcaseVideo | null>(null);
    const navigate = useNavigate();

    const [emblaRef, emblaApi] = useEmblaCarousel({
        align: 'start',
        slidesToScroll: 1,
        breakpoints: {
            '(min-width: 768px)': { slidesToScroll: 2 },
            '(min-width: 1024px)': { slidesToScroll: 3 }
        }
    });

    const scrollPrev = useCallback(() => {
        if (emblaApi) emblaApi.scrollPrev();
    }, [emblaApi]);

    const scrollNext = useCallback(() => {
        if (emblaApi) emblaApi.scrollNext();
    }, [emblaApi]);

    useEffect(() => {
        if (!examName || !userId) return;

        const loadData = async () => {
            setIsLoading(true);
            try {
                // Fetch videos for active exam using inner join with learning_exams
                const { data: vids, error: vidsError } = await (supabase as any)
                    .from('exam_showcase_videos')
                    .select('id, title, description, youtube_video_id, thumbnail_url, course_id, learning_exams!inner(name)')
                    .eq('is_active', true)
                    .eq('placement', 'dashboard')
                    .order('position', { ascending: true });

                console.log('SHOWCASE VIDEOS FETCHED:', vids);
                console.log('Current examName:', examName);
                
                if (vidsError) throw vidsError;

                // Filter locally just in case
                const filteredVids = vids?.filter((v: any) => v.learning_exams?.name?.toLowerCase().includes(examName.toLowerCase().split(' ')[0])) || [];
                console.log('SHOWCASE VIDEOS FILTERED:', filteredVids);

                // Only get enrollments if they are actually needed (we have videos with course_id)
                const courseIds = filteredVids.filter((v: any) => v.course_id).map((v: any) => v.course_id);
                const enrollments = new Set<string>();

                // 1. Fetch course enrollments
                if (courseIds.length > 0) {
                    const { data: enrollmentData } = await (supabase as any)
                        .from('course_enrollments')
                        .select('course_id')
                        .eq('user_id', userId)
                        .in('course_id', courseIds)
                        .eq('status', 'active')
                        .gt('expires_at', new Date().toISOString());

                    if (enrollmentData) {
                        enrollmentData.forEach((e: any) => enrollments.add(e.course_id));
                    }
                }

                // 2. Fetch preview status from course_lectures
                const ytIds = filteredVids.map((v: any) => v.youtube_video_id);
                let previewIds = new Set<string>();
                if (ytIds.length > 0) {
                    const { data: previewData, error: previewError } = await (supabase as any)
                        .from('course_lectures')
                        .select('youtube_video_id, is_preview')
                        .in('youtube_video_id', ytIds)
                        .eq('is_preview', true);
                    
                    if (previewData) {
                        previewIds = new Set(previewData.map((p: any) => p.youtube_video_id));
                    }
                }

                // Attach is_preview to the videos
                const finalVids = filteredVids.map((v: any) => ({
                    ...v,
                    is_preview: previewIds.has(v.youtube_video_id)
                }));

                console.log('FINAL VIDEOS RENDERED:', finalVids);

                setVideos(finalVids);
                setEnrolledCourseIds(enrollments);
            } catch (error) {
                console.error('Error loading showcase videos:', error);
            } finally {
                setIsLoading(false);
            }
        };

        loadData();
    }, [examName, userId]);

    if (isLoading || videos.length === 0) return null;

    if (APP_UI) {
        const cards = videos.map((video) => ({ video, open: !video.course_id || enrolledCourseIds.has(video.course_id) || getPlanCourseEntitlement(planProfile, config, video.course_id).covered || Boolean(video.is_preview) }))
            .filter((x) => PURCHASES_ENABLED || x.open);
        if (cards.length === 0) return null;
        return (
            <>
                <Strip wide title="Featured videos" cards={cards.map(({ video, open }) => ({
                    key: video.id, img: video.thumbnail_url || `https://img.youtube.com/vi/${video.youtube_video_id}/hqdefault.jpg`, title: video.title, sub: video.description, play: open, locked: !open,
                    onClick: () => (open ? setPlayingVideo(video) : navigate(`/courses/${video.course_id}/checkout`)),
                }))} />
                {playingVideo && (
                    <LessonPlayer
                        lessons={[{ id: playingVideo.id, title: playingVideo.title, videoId: playingVideo.youtube_video_id, poster: playingVideo.thumbnail_url }]}
                        currentId={playingVideo.id} onClose={() => setPlayingVideo(null)}
                    />
                )}
            </>
        );
    }

    if (!APP_UI && isDesk()) {
        return (
            <>
                <Lessons title="From the video course" clips={videos.map((video) => {
                    const yours = !video.course_id || enrolledCourseIds.has(video.course_id) || getPlanCourseEntitlement(planProfile, config, video.course_id).covered;
                    const open = yours || Boolean(video.is_preview);
                    return {
                        id: video.id, title: video.title.replace(/\s+\|\s+/g, ': ').replace(/^lecture/, 'Lecture'), text: video.description, open,
                        img: video.thumbnail_url || `https://img.youtube.com/vi/${video.youtube_video_id}/hqdefault.jpg`,
                        onOpen: () => (open ? setPlayingVideo(video) : navigate(`/courses/${video.course_id}`)),
                        course: video.course_id && !yours ? { onOpen: () => navigate(`/courses/${video.course_id}`) } : undefined,
                    };
                })} />
                {playingVideo && (
                    <LessonPlayer
                        lessons={[{ id: playingVideo.id, title: playingVideo.title, videoId: playingVideo.youtube_video_id, poster: playingVideo.thumbnail_url }]}
                        currentId={playingVideo.id} onClose={() => setPlayingVideo(null)}
                    />
                )}
            </>
        );
    }

    return (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
                <div>
                    <h2 className="text-sm md:text-base font-black text-slate-900 dark:text-white">
                        Featured videos
                    </h2>
                    <p className="text-xs text-slate-400 font-normal">Exclusive content and highly recommended lectures</p>
                </div>
                <div className="flex items-center gap-1.5">
                    <button onClick={scrollPrev} className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-colors">
                        <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={scrollNext} className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-colors">
                        <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            <div className="overflow-hidden" ref={emblaRef}>
                <div className="flex gap-4">
                    {videos.map((video) => {
                        // A video is accessible if enrolled, covered by active plan, or marked as free preview
                        const isPlanCovered = video.course_id ? getPlanCourseEntitlement(planProfile, config, video.course_id).covered : false;
                        const isEnrolled = video.course_id ? (enrolledCourseIds.has(video.course_id) || isPlanCovered || video.is_preview) : true;
                        if (!PURCHASES_ENABLED && !isEnrolled) return null;
                        
                        return (
                            <div key={video.id} className="flex-[0_0_80%] sm:flex-[0_0_46%] lg:flex-[0_0_31%] 2xl:flex-[0_0_24%] min-w-0">
                                <div 
                                    className="cursor-pointer group"
                                    onClick={() => {
                                        if (isEnrolled || !video.course_id) {
                                            setPlayingVideo(video);
                                        } else {
                                            navigate(`/courses/${video.course_id}/checkout`);
                                        }
                                    }}
                                >
                                    <div className="group relative rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800 shadow-2xs aspect-video bg-slate-900">
                                        {/* Thumbnail */}
                                        <img 
                                            src={video.thumbnail_url || `https://img.youtube.com/vi/${video.youtube_video_id}/maxresdefault.jpg`} 
                                            alt={video.title}
                                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                        />
                                        
                                        {/* Play Button Overlay */}
                                        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                                            <div className="w-8 h-8 rounded-full bg-white/25 backdrop-blur-md flex items-center justify-center border border-white/30 text-white shadow-sm transition-transform duration-300 group-hover:scale-110">
                                                <Play className="w-3.5 h-3.5 text-white fill-white ml-0.5" />
                                            </div>
                                        </div>

                                        {/* Hover CTA Overlay for locked courses */}
                                        {!isEnrolled && video.course_id && (
                                            <div className="absolute inset-0 bg-black/80 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-center p-3 text-center">
                                                <Lock className="w-5 h-5 text-amber-400 mb-1.5" />
                                                <h4 className="text-white font-bold text-xs mb-0.5">Unlock Course</h4>
                                                <Button 
                                                    size="sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate(`/courses/${video.course_id}/checkout`);
                                                    }}
                                                    className="bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] h-7 px-3 rounded-full mt-1"
                                                >
                                                    Enroll Now
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                    <div className="mt-2.5">
                                        <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 transition-colors">
                                            {video.title}
                                        </h3>
                                        <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5 font-medium">
                                            {video.description || `${examName || 'CEnT-S 2027'} · Video`}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Video Player Modal */}
            {IS_NATIVE_APP && playingVideo && (
                <LessonPlayer
                    lessons={[{ id: playingVideo.id, title: playingVideo.title, videoId: playingVideo.youtube_video_id, poster: playingVideo.thumbnail_url }]}
                    currentId={playingVideo.id} onClose={() => setPlayingVideo(null)}
                />
            )}
            <Dialog open={!IS_NATIVE_APP && !!playingVideo} onOpenChange={(open) => !open && setPlayingVideo(null)}>
                <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black border-none [&>button]:text-white" aria-describedby={undefined}>
                    <DialogTitle className="sr-only">{playingVideo?.title || 'Video Player'}</DialogTitle>
                    {playingVideo && (
                        <div className="aspect-video w-full relative bg-black">
                            <SecureYouTubePlayer
                                videoId={playingVideo.youtube_video_id}
                                title={playingVideo.title}
                            />
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
});
