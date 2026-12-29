import path from 'path';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';

import {
  PRODUCTION_LOGIN_PORTAL_ORIGIN,
  PRODUCTION_API_ORIGIN,
} from '../../deploy/production-urls.mjs';

/** Défaut au build portail institutionnel si `VITE_LOGIN_PORTAL_URL` absent. */
if (
  process.env.NODE_ENV === 'production' &&
  (process.env.VITE_PORTAL_SURFACE === 'public' ||
    process.env.VITE_PORTAL_SURFACE === 'discover') &&
  !process.env.VITE_LOGIN_PORTAL_URL?.trim()
) {
  process.env.VITE_LOGIN_PORTAL_URL = PRODUCTION_LOGIN_PORTAL_ORIGIN;
}

const rawPort = process.env.PORT ?? '4173';
const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? '/';

function rewriteProxiedSessionCookies(cookie: string): string {
  return cookie
    .replace(/;\s*Secure/gi, '')
    .replace(/;\s*Domain=[^;]*/gi, '')
    .replace(/;\s*SameSite=None/gi, '; SameSite=Lax');
}

const apiProxy = {
  // Port de recette locale : jamais de repli silencieux sur les données officielles.
  target: process.env.VITE_API_PROXY_TARGET ?? (port === 26270 && process.env.NODE_ENV !== 'production'
    ? 'http://127.0.0.1:26304' : PRODUCTION_API_ORIGIN),
  changeOrigin: true,
  cookieDomainRewrite: '',
  configure(proxy: {
    on: (event: 'proxyRes', handler: (proxyRes: { headers: Record<string, string | string[] | undefined> }) => void) => void;
  }) {
    proxy.on('proxyRes', (proxyRes) => {
      const raw = proxyRes.headers['set-cookie'];
      if (!raw) return;
      const cookies = Array.isArray(raw) ? raw : [raw];
      proxyRes.headers['set-cookie'] = cookies.map(rewriteProxiedSessionCookies);
    });
  },
};

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    {
      name: 'pnigvs-app-install-surface',
      transformIndexHtml(html) {
        // The public and login origins must not install a shortcut to a nonexistent local /app.
        if (['public', 'discover', 'login'].includes(process.env.VITE_PORTAL_SURFACE ?? '')) {
          return html.replace(/^[ \t]*<link rel="manifest"[^>]*>\s*$/gm, '')
            .replace(/^[ \t]*<meta name="apple-mobile-web-app-[^"]+"[^>]*>\s*$/gm, '');
        }
        return html;
      },
    },
    tailwindcss(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
    proxy: {
      '/api': apiProxy,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': apiProxy,
    },
  },
});
