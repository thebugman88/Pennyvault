import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const PUBLIC_SITEMAP_PATHS = [
  '/',
  '/about',
  '/how-it-works',
  '/calculator',
  '/trade-in',
  '/rewards',
  '/supported-cards',
  '/penny-points',
  '/security-trust',
  '/faq',
  '/coming-soon',
  '/contact',
  '/legal/terms-of-service',
  '/legal/privacy-policy',
  '/legal/cookie-policy',
  '/legal/acceptable-use',
  '/legal/gift-card-submission',
  '/legal/ownership-declaration',
  '/legal/fraud-prevention',
  '/legal/rewards-redemption',
  '/legal/refund-reversal',
  '/legal/dispute-resolution',
  '/legal/account-deletion',
  '/legal/data-retention',
  '/legal/electronic-signature',
  '/legal/accessibility',
];

function buildRobotsTxt(siteUrl: string): string {
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /dashboard',
    'Disallow: /profile',
    'Disallow: /admin',
  ];
  if (siteUrl) {
    lines.push(`Sitemap: ${siteUrl}/sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}

function buildSitemapXml(siteUrl: string): string {
  const urls = PUBLIC_SITEMAP_PATHS.map((routePath) => {
    const loc = siteUrl ? `${siteUrl}${routePath}` : routePath;
    const priority = routePath === '/' ? '1.0' : routePath.startsWith('/legal/') ? '0.4' : '0.8';
    return `  <url><loc>${loc}</loc><changefreq>weekly</changefreq><priority>${priority}</priority></url>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export default defineConfig(() => {
  const configuredSiteUrl = (process.env.VITE_SITE_URL || process.env.APP_URL || '')
    .trim()
    .replace(/\/+$/, '');

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'pennyvault-seo-files',
        configureServer(server) {
          server.middlewares.use('/robots.txt', (req, res) => {
            const proto = (req.headers['x-forwarded-proto'] as string | undefined) || 'http';
            const host = req.headers.host ? `${proto}://${req.headers.host}` : '';
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(buildRobotsTxt(configuredSiteUrl || host));
          });
          server.middlewares.use('/sitemap.xml', (req, res) => {
            const proto = (req.headers['x-forwarded-proto'] as string | undefined) || 'http';
            const host = req.headers.host ? `${proto}://${req.headers.host}` : '';
            res.setHeader('Content-Type', 'application/xml; charset=utf-8');
            res.end(buildSitemapXml(configuredSiteUrl || host));
          });
        },
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(import.meta.dirname, 'dist');
          if (!fs.existsSync(distDir)) return;
          fs.writeFileSync(path.join(distDir, 'robots.txt'), buildRobotsTxt(configuredSiteUrl));
          fs.writeFileSync(path.join(distDir, 'sitemap.xml'), buildSitemapXml(configuredSiteUrl));
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // Allow AI Studio Cloud Run preview and shared proxy host headers.
      allowedHosts: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
