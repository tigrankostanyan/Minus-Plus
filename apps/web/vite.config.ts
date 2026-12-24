import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const apiProxyTarget = (process.env.API_PROXY_TARGET || 'http://127.0.0.1:3300').replace(/\/+$/, '')
const isStaticSpa = process.env.STATIC_SPA === 'true'

export default defineConfig({
  server: {
    port: 5000,
    host: true,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
      '/images': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
    },
  },
  resolve: {
    tsconfigPaths: true,
    dedupe: [
      'react',
      'react-dom',
      '@tanstack/react-router',
      '@tanstack/router-core',
      '@tanstack/history',
      '@tanstack/react-store',
      '@tanstack/store',
      '@tanstack/react-start',
      'seroval',
    ],
  },
  build: {
    minify: true,
    cssMinify: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) {
            return 'react-vendor'
          }
          if (
            /[\\/]node_modules[\\/]@tanstack[\\/](react-router|router-core|history|react-store|store)[\\/]/.test(
              id,
            )
          ) {
            return 'router'
          }
        },
      },
    },
  },
  plugins: [
    tailwindcss(),
    ...(isStaticSpa
      ? [
          tanstackStart({
            spa: {
              enabled: true,
              prerender: { outputPath: '/index.html', crawlLinks: false },
            },
          }),
        ]
      : [
          tanstackStart(),
          nitro({
            serverDir: './server',
            compressPublicAssets: { gzip: true, brotli: true },
            routeRules: {
              '/assets/**': {
                headers: {
                  'Cache-Control': 'public, max-age=31536000, immutable',
                },
              },
              '/styles/**': {
                headers: {
                  'Cache-Control': 'public, max-age=31536000, immutable',
                },
              },
              '/site.webmanifest': {
                headers: {
                  'Cache-Control': 'public, max-age=31536000, immutable',
                },
              },
              '/sounds/**': {
                headers: {
                  'Cache-Control': 'public, max-age=31536000, immutable',
                },
              },
              '/product/**': {
                headers: {
                  'Cache-Control': 'no-cache, no-store, must-revalidate',
                },
              },
              '/admin/reset-password': {
                headers: {
                  'Referrer-Policy': 'no-referrer',
                  'Cache-Control': 'no-store, no-cache, must-revalidate',
                },
              },
              '/admin/reset-password/**': {
                headers: {
                  'Referrer-Policy': 'no-referrer',
                  'Cache-Control': 'no-store, no-cache, must-revalidate',
                },
              },
              '/**': {
                headers: {
                  'Content-Security-Policy':
                    "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; worker-src 'self' blob:; child-src 'self' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com https://nominatim.openstreetmap.org https://challenges.cloudflare.com; frame-src 'self' https://www.openstreetmap.org https://maps.google.com https://www.google.com https://yandex.ru https://yandex.com https://yandex.am https://challenges.cloudflare.com; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';",
                  'X-Content-Type-Options': 'nosniff',
                  'X-Frame-Options': 'DENY',
                  'Referrer-Policy': 'strict-origin-when-cross-origin',
                  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self), payment=()',
                  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
                  'X-Permitted-Cross-Domain-Policies': 'none',
                },
              },
              '/api/**': { proxy: `${apiProxyTarget}/api/**` },
              '/images/**': { proxy: `${apiProxyTarget}/images/**` },
            },
          }),
        ]),
    viteReact(),
  ],
})
