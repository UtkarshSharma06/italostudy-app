export function openDoubtsterIntro(options?: { onceKey?: string | null }) {
  if (typeof window === 'undefined') return;

  const intro = (window as any).DoubtsterIntro;
  if (intro && typeof intro.open === 'function') {
    intro.open({
      target: '#doubtster-header-btn',
      videoUrl: '/media/doubtster-sample-explainer.mp4',
      comingSoon: true,
      onceKey: options?.onceKey ?? null,
    });
  }
}
