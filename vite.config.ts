import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const isStaticDemo = env.VITE_STATIC_DEMO !== 'false';
  const alias: Array<{ find: string | RegExp; replacement: string }> = [
    { find: '@', replacement: path.resolve(__dirname, '.') },
  ];

  if (isStaticDemo) {
    alias.push(
      {
        find: /^(?:\.\.?\/)*firebase$/,
        replacement: path.resolve(__dirname, 'src/staticFirebase.ts'),
      },
      {
        find: 'firebase/auth',
        replacement: path.resolve(__dirname, 'src/staticFirebaseAuth.ts'),
      },
      {
        find: /^\.\/utils\/firestoreSync$/,
        replacement: path.resolve(__dirname, 'src/staticFirestoreSync.ts'),
      }
    );
  }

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
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          if (isStaticDemo) {
            // Unused AI Studio exports are not app content and embed remote font links.
            for (const unusedDir of [
              path.resolve(distAssets, 'aistudio'),
              path.resolve(distDir, 'assets', 'aistudio'),
            ]) {
              fs.rmSync(unusedDir, { recursive: true, force: true });
            }
          }
        },
      },
    ],
    resolve: { alias },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
