import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Apps Script's HTML service serves one HTML document (it has no static file hosting), so the production page must be a single file
 * with its script and styles inline. This plugin does that after the normal build. Scripts are classic (not modules) and placed at the
 * end of the body so the page works inside the sandboxed iframe Google wraps around a web app.
 */
function inlineEverything(): Plugin {
  const safe = (js: string) => js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  return {
    name: 'mb-inline-everything',
    enforce: 'post',
    generateBundle(_o, bundle) {
      const htmlKey = Object.keys(bundle).find((k) => k.endsWith('.html'));
      if (!htmlKey) return;
      const html = bundle[htmlKey];
      if (html.type !== 'asset') return;
      let out = String(html.source);
      const scripts: string[] = [];
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === 'chunk' && name.endsWith('.js')) {
          scripts.push(file.code);
          out = out.replace(new RegExp(`\\s*<script[^>]*src="[^"]*${name.split('/').pop()}"[^>]*></script>`), '');
          delete bundle[name];
        } else if (file.type === 'asset' && name.endsWith('.css')) {
          out = out.replace(new RegExp(`\\s*<link[^>]*href="[^"]*${name.split('/').pop()}"[^>]*>`), '');
          out = out.replace('</head>', () => `<style>${String(file.source)}</style>\n</head>`);
          delete bundle[name];
        }
      }
      out = out.replace('</body>', () => `<script>${scripts.map(safe).join('\n')}</script>\n</body>`);
      html.source = out;
    },
  };
}

// MB_TARGET=preview builds the home-testing page; the default builds the page that ships inside the Apps Script web app.
const preview = process.env.MB_TARGET === 'preview';

export default defineConfig({
  plugins: [react(), inlineEverything()],
  base: './',
  build: {
    outDir: preview ? 'dist/preview' : 'dist/web',
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: preview ? 'preview.html' : 'index.html',
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
});
