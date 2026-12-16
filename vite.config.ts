import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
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

          // Generate the offline asset list after copied assets are in place.
          // Audio/video are deliberately excluded and cached only when played.
          const includedExtensions = new Set([
            '.js', '.css', '.woff', '.woff2', '.ttf', '.otf',
            '.svg', '.png', '.jpg', '.jpeg', '.webp', '.avif',
          ]);
          const urls: string[] = [];
          const visit = (directory: string) => {
            if (!fs.existsSync(directory)) return;
            for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
              const absolutePath = path.join(directory, entry.name);
              if (entry.isDirectory()) {
                visit(absolutePath);
                continue;
              }
              const relativePath = path.relative(distDir, absolutePath).split(path.sep).join('/');
              if (includedExtensions.has(path.extname(entry.name).toLowerCase())) {
                urls.push(`/${relativePath}`);
              }
            }
          };

          visit(path.join(distDir, 'assets'));
          visit(path.join(distDir, 'src/assets'));
          fs.writeFileSync(
            path.join(distDir, 'precache-manifest.json'),
            JSON.stringify(urls.sort(), null, 2)
          );
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    // Keep audio/video as real files under /assets instead of base64 data URLs.
    // Empty or tiny media files were previously inlined as data:video/mp4;base64,DQo=
    // which browsers cannot decode.
    build: {
      assetsInlineLimit: 0,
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
