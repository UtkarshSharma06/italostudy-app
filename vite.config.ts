import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import { VitePWA } from 'vite-plugin-pwa';
import path from "path";
import fs from "fs";

const APP_START_SCREEN = `<div id="app-sk" role="status" aria-label="Loading">
      <img class="sk-light" src="/app-logo.webp" alt="" width="150" height="106"><img class="sk-dark" src="/app-logo-dark.webp" alt="" width="150" height="106"><i><b></b></i>
    </div>
    <style>
      #app-sk{position:fixed;inset:0;z-index:99999;background:#fff;display:flex;align-items:center;justify-content:center}
      #app-sk .sk-dark,.dark #app-sk .sk-light{display:none}.dark #app-sk{background:#020617}.dark #app-sk .sk-dark{display:block}
      #app-sk i{position:absolute;top:calc(50% + 85px);width:96px;height:4px;border-radius:4px;overflow:hidden;background:#6b2fe026;opacity:0;animation:sk-show .3s .7s forwards}
      #app-sk b{display:block;width:50%;height:100%;border-radius:4px;background:#7a63ff;animation:sk-run 1.1s ease-in-out infinite}
      @keyframes sk-show{to{opacity:1}}@keyframes sk-run{from{transform:translateX(-110%)}to{transform:translateX(210%)}}
      @media (prefers-reduced-motion:reduce){#app-sk b{animation:none;width:100%}}
    </style>
    `;

/**
 * Removes website-only parts from the files packed into the Android app.
 * `full` keeps what buying needs; android/app/build.gradle reads its marker file.
 */
const androidBuild = (full: boolean): Plugin => {
  let outDir = '';
  return {
    name: 'android-build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    transformIndexHtml(html) {
      return (full ? html : html.replace(/<script src="\/js\/store-intro\.js[^>]*><\/script>/, ''))
        .replace(/<!-- Google tag \(gtag\.js\) -->[\s\S]*?gtag\('config'[\s\S]*?<\/script>/, '')
        .replace(/<link rel="manifest"[^>]*>/, '')
        // The app opens on its logo, the same as the Android start screen before it.
        .replace(/<!-- Dashboard Skeleton -->[\s\S]*?(?=<script>\s*\/\/ Early capture)/, APP_START_SCREEN)
        .replace(/ \/\/ Immediately hide the dashboard skeleton[\s\S]*?(?=<\/script>)/, '')
        // Android adds the status and navigation bar spacing itself.
        .replace(', viewport-fit=cover', '');
    },
    closeBundle() {
      const unused = [
        ...(full ? ['images/mockups', 'images/hero', 'images/student-hero-bg.png', 'images/android-logo-3d.png', 'images/android-phone-mockup.png', 'images/apk-safety-status.png'] : ['js/store-intro.js', 'payments', 'images']),
        'splash', 'logo_b64.txt',
        'delete-account.html', '.well-known', 'pwa-logo.png', 'pwa-logo-ios.png', '1.png',
        'play-protect.png', 'play-protect.webp', 'history_3d_clock.png',
        'italostudy-doubtster-intro-popup.html', 'OneSignalSDKWorker.js', 'manifest.webmanifest',
        'ads.txt', 'robots.txt', 'llms.txt', 'sitemap.xml', 'sitemap-core.xml',
        'screenshot-analytics.jpg', 'screenshot-analytics-dark.jpg',
        'screenshot-dashboard.jpg', 'screenshot-dashboard-dark.jpg',
        'screenshot-quiz.jpg', 'screenshot-quiz-dark.jpg',
        'screenshot-study.jpg', 'screenshot-study-dark.jpg',
        'security-audit.png', 'security-audit.webp',
        'supabase_reset_password_email_embedded.html',
      ];
      for (const file of unused) {
        fs.rmSync(path.join(outDir, file), { recursive: true, force: true });
      }
      if (full) fs.writeFileSync(path.join(outDir, 'full-build.txt'), 'Has its own checkout. Not for Google Play.\n');
    },
  };
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isAndroid = mode === 'android' || mode === 'android-full';
  return {
  server: {
    host: "0.0.0.0",
    port: 8080,
    hmr: { clientPort: 8080 },
  },
  plugins: [
    react(),
    isAndroid && androidBuild(mode === 'android-full'),
    // The app ships its own files, so a service worker would only serve old ones after an update.
    !isAndroid && VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      includeAssets: ['favicon.ico', 'logo-dark-compact.png', 'italostudy-logo.png', 'sidebar-logo.png', 'pwa-logo.png', 'pwa-logo-ios.png'],
      manifest: {
        id: '/',
        name: 'ItaloStudy',
        short_name: 'ItaloStudy',
        description: 'Your ultimate companion for medical and academic studies in Italy.',
        theme_color: '#6366f1',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        orientation: 'portrait',
        icons: [
          {
            src: '/pwa-logo-ios.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-logo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-logo.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff,woff2}'],
        // Exclude heavy AI proctoring, 3D labs, and PDF generation from initial precache
        // so initial mobile PWA install size drops from 22MB down to < 3MB
        globIgnores: ['**/chunk-ai*.js', '**/chunk-three*.js', '**/chunk-pdf*.js'],
        // Maximum size for precached shell assets
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                // Fallback: Show the prompt anyway after 3 seconds to "introduce" the feature
                // if it's not already visible.
                // window.debugPWA = true;
                maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'gstatic-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // <== 365 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          {
            urlPattern: /^https:\/\/ik\.imagekit\.io\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'imagekit-images-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 30 // <== 30 days
              }
            }
          }
        ]
      },
      devOptions: {
        enabled: false,
        type: 'module'
      }
    }),

  ].filter(Boolean),
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
    dedupe: ['react', 'react-dom', 'react-router-dom'],
  },
  // Drop console/debugger statements from production builds only
  esbuild: {
    drop: mode === 'production' ? ['console', 'debugger'] : [],
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
      },
      output: {
        manualChunks(id) {
          const nid = id.replace(/\\/g, '/');
          // Small helpers every page needs. Left alone they land in a heavy chunk, which then loads at every start.
          if (nid.includes('vite/preload-helper') || nid.includes('commonjsHelpers')) return 'vendor';
          if (!nid.includes('node_modules')) return;

          // ─── Core React Runtime (never depends on UI/3D/Charts) ───────────
          if (
            nid.includes('/node_modules/react/') ||
            nid.includes('/node_modules/react-dom/') ||
            nid.includes('/node_modules/scheduler/') ||
            nid.includes('/node_modules/react-router/') ||
            nid.includes('/node_modules/react-router-dom/') ||
            nid.includes('/node_modules/@remix-run/')
          ) {
            return 'vendor';
          }

          // ─── Heavy Standalone Engines ──────────────────────────────────────
          if (nid.includes('@tensorflow') || nid.includes('@mediapipe') || nid.includes('tesseract.js')) return 'chunk-ai';
          if (nid.includes('jspdf') || nid.includes('html2canvas')) return 'chunk-pdf';
          if (
            nid.includes('/node_modules/three') ||
            nid.includes('/node_modules/@react-three/') ||
            nid.includes('/node_modules/troika-') ||
            nid.includes('/node_modules/maath/') ||
            nid.includes('/node_modules/camera-controls/') ||
            nid.includes('/node_modules/meshline/') ||
            nid.includes('/node_modules/detect-gpu/') ||
            nid.includes('/node_modules/webgl-sdf-generator/') ||
            nid.includes('/node_modules/bidi-js/') ||
            nid.includes('/node_modules/suspend-react/') ||
            nid.includes('/node_modules/its-fine/') ||
            nid.includes('/node_modules/react-reconciler/') ||
            nid.includes('/node_modules/zustand/') ||
            nid.includes('/node_modules/@use-gesture/') ||
            nid.includes('/node_modules/react-use-measure/') ||
            nid.includes('/node_modules/tunnel-rat/') ||
            nid.includes('/node_modules/stats-gl/')
          ) {
            return 'chunk-three';
          }
          if (nid.includes('tinymce') || nid.includes('@tinymce')) return 'chunk-editor';

          // ─── Large Services ───────────────────────────────────────────────
          if (nid.includes('@supabase')) return 'chunk-supabase';
          if (nid.includes('@aws-sdk')) return 'chunk-aws';
          if (nid.includes('livekit')) return 'chunk-livekit';

          // ─── Animations & Charts ──────────────────────────────────────────
          if (nid.includes('framer-motion')) return 'chunk-motion';
          if (nid.includes('recharts')) return 'chunk-charts';

          // ─── Internationalisation ─────────────────────────────────────────
          if (nid.includes('i18next') || nid.includes('react-i18next')) return 'chunk-i18n';

          // ─── Core UI Libraries ────────────────────────────────────────────
          if (
            nid.includes('/node_modules/@radix-ui/') ||
            nid.includes('/node_modules/lucide-react/') ||
            nid.includes('/node_modules/@tanstack/') ||
            nid.includes('/node_modules/sonner/') ||
            nid.includes('/node_modules/cmdk/') ||
            nid.includes('/node_modules/vaul/') ||
            nid.includes('/node_modules/date-fns/') ||
            nid.includes('/node_modules/clsx/') ||
            nid.includes('/node_modules/tailwind-merge/') ||
            nid.includes('/node_modules/class-variance-authority/') ||
            nid.includes('/node_modules/zod/')
          ) {
            return 'vendor-ui';
          }
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      }
    },
    minify: 'esbuild',
    chunkSizeWarningLimit: 600,
    cssCodeSplit: true,
    sourcemap: false,
    reportCompressedSize: false,
    target: ['es2020', 'chrome96', 'safari15', 'firefox95'],
    cssMinify: true,
  },
  optimizeDeps: {
    include: [
      'react', 'react-dom', 'react-router-dom',
      '@supabase/supabase-js', 'framer-motion',
      'clsx', 'tailwind-merge',
      'recharts',
    ],
  },
};
});
