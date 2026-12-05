import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

/**
 * Đóng gói toàn bộ JS & CSS vào duy nhất 1 tệp dist/index.html
 * để có thể mở trực tiếp ngoại tuyến qua file:// mà không cần máy chủ hay CDN.
 */
function inlineSingleFileHtmlPlugin() {
  return {
    name: 'mta-singlefile-inline-html',
    apply: 'build' as const,
    enforce: 'post' as const,
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(import.meta.dirname, 'dist');
      const indexPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;

      let html = fs.readFileSync(indexPath, 'utf-8');
      const filesToDelete = new Set<string>();

      // Inline all <link rel="stylesheet" ... href="...">
      html = html.replace(
        /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
        (fullMatch, href: string) => {
          const cleanRel = href.replace(/^\.?\//, '');
          const assetPath = path.join(distDir, cleanRel);
          if (!fs.existsSync(assetPath)) return fullMatch;
          const cssContent = fs.readFileSync(assetPath, 'utf-8');
          filesToDelete.add(assetPath);
          return `<style>\n${cssContent}\n</style>`;
        }
      );

      // Remove modulepreload links pointing to inlined assets
      html = html.replace(
        /<link\b[^>]*rel=["']modulepreload["'][^>]*href=["']([^"']+)["'][^>]*\/?>\s*/gi,
        ''
      );

      // Inline all <script type="module" ... src="..."></script>
      const inlinedScripts: string[] = [];
      html = html.replace(
        /<script\b[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
        (fullMatch, src: string) => {
          const cleanRel = src.replace(/^\.?\//, '');
          const assetPath = path.join(distDir, cleanRel);
          if (!fs.existsSync(assetPath)) return fullMatch;
          // Escape literal </script sequences inside JS strings so HTML parser does not terminate early
          const jsContent = fs
            .readFileSync(assetPath, 'utf-8')
            .replace(/<\/script/gi, '<\\/script');
          filesToDelete.add(assetPath);
          inlinedScripts.push(`<script type="module">\n${jsContent}\n</script>`);
          return '';
        }
      );

      if (inlinedScripts.length > 0) {
        const joined = inlinedScripts.join('\n');
        html = html.replace(/<\/body>/i, () => `${joined}\n</body>`);
      }

      fs.writeFileSync(indexPath, html, 'utf-8');

      // Clean up standalone bundled asset files so dist/index.html is truly self-contained
      for (const filePath of filesToDelete) {
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        const remaining = fs.readdirSync(assetsDir);
        if (remaining.length === 0) {
          fs.rmdirSync(assetsDir);
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs still resolve if any exist.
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
      inlineSingleFileHtmlPlugin(),
    ],
    build: {
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
