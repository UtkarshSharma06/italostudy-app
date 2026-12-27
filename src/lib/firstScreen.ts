/**
 * The app draws its welcome or login screen before its code has loaded (src/app-ui/first.tsx). This puts the
 * working screen in its place, and carries over what the student typed or tapped while they waited.
 */
const FIELDS = 'input';
const TAPS = 'button';

export function swapFirstScreen(root: HTMLElement) {
    const first = document.getElementById('app-first');
    if (!first) return false;
    const drawn = first.querySelector<HTMLElement>('[data-screen]');
    const real = drawn && root.querySelector<HTMLElement>(`[data-screen="${drawn.dataset.screen}"]`);
    const tapped = Number(first.dataset.tap ?? -1);
    if (real) {
        const fields = real.querySelectorAll<HTMLInputElement>(FIELDS);
        const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        drawn.querySelectorAll<HTMLInputElement>(FIELDS).forEach((from, i) => {
            const to = fields[i];
            if (!to) return;
            if (from.value) {
                setValue.call(to, from.value);
                to.dispatchEvent(new Event('input', { bubbles: true }));
            }
            // Moving straight from one field to the other keeps the keyboard open.
            if (from === document.activeElement) to.focus({ preventScroll: true });
        });
    }
    first.remove();
    document.getElementById('app-first-css')?.remove();
    // After React has taken in the typed text.
    if (real && tapped >= 0) setTimeout(() => real.querySelectorAll<HTMLButtonElement>(TAPS)[tapped]?.click());
    return true;
}
