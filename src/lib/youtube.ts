declare global {
    interface Window {
        YT: any;
        onYouTubeIframeAPIReady: () => void;
    }
}

let loading: Promise<void> | null = null;

/** Loads YouTube's player code once. Rejects when it can't be reached, and the next call tries again. */
export function loadYTApi(): Promise<void> {
    if (window.YT?.Player) return Promise.resolve();
    loading ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        const fail = () => { loading = null; script.remove(); reject(new Error('YouTube could not be reached')); };
        const timer = setTimeout(fail, 15000);
        window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); resolve(); };
        script.onerror = () => { clearTimeout(timer); fail(); };
        script.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(script);
    });
    return loading;
}

/** The video's ID from any usual YouTube link, or '' when it isn't one. */
export function youTubeId(url?: string | null): string {
    return url?.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)?.[1] || '';
}
