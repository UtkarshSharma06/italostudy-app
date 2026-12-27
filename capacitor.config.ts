import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.italostudy.app',
  appName: 'ItaloStudy',
  webDir: 'dist',

  // Serve the packed files under the website's own address, so Supabase functions,
  // YouTube and other services see the same origin as app.italostudy.com.
  server: {
    hostname: 'app.italostudy.com',
    androidScheme: 'https',
  },

  plugins: {
    // ── Keyboard ─────────────────────────────────────────────────────────────
    Keyboard: {
      resize: 'body',
    },
  },

  // Android-specific overrides
  android: {
    // Only the plugins the app calls. Push and local notifications are left out
    // because they add permissions and services nothing uses yet.
    includePlugins: [
      '@capacitor/action-sheet',
      '@capacitor/app',
      '@capacitor/browser',
      '@capacitor/device',
      '@capacitor/filesystem',
      '@capacitor/haptics',
      '@capacitor/keyboard',
      '@capacitor/preferences',
      '@capacitor/share',
      '@capgo/native-purchases',
    ],
    appendUserAgent: 'ItaloStudy-Android',
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },

  // iOS-specific overrides
  ios: {
    appendUserAgent: 'ItaloStudy-iOS',
    contentInset: 'always',
    scrollEnabled: true,
  },
};

export default config;
