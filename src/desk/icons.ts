import { ICONS as SHARED } from '@/app-ui/icons';

/** Line icons for the desktop site, drawn on the same 24 px grid as the app's. */
export const ICONS = {
  ...SHARED,
  turn: '<path d="M8 5.500v13l10.500-6.500z"/>',
  target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4.200"/><circle cx="12" cy="12" r=".6"/>',
  book: '<path d="M5 5.500A2 2 0 0 1 7 3.500h12v14H7a2 2 0 0 0-2 2zM5 19.500a2 2 0 0 0 2 1.500h12v-3.500"/>',
  uni: '<path d="M3 9.500L12 4l9 5.500zM5.500 12v5.500M10 12v5.500M14 12v5.500M18.500 12v5.500M3.500 20h17"/>',
  dl: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>',
  reset: '<path d="M4.500 12a7.500 7.500 0 1 0 2.300-5.400L4.500 9M4.500 4.500V9H9"/>',
  down2: '<path d="M6 9.5l6 6 6-6"/>',
  gear: '<path d="M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9"/><circle cx="15.2" cy="7.5" r="2.3"/><circle cx="8.7" cy="16.5" r="2.3"/>',
  side: '<rect x="3.500" y="4.500" width="17" height="15" rx="3.500"/><path d="M9.500 4.500v15"/>',
} as const;

export type IconName = keyof typeof ICONS;
