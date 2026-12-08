import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** public/sw.js-dəki __BUILD_ID__-ni build fayllarının hash-i ilə əvəz edir: kod dəyişəndə keş adı da dəyişir */
function swBuildId(): Plugin {
  let outDir = 'dist';
  let id = '';
  return {
    name: 'sw-build-id',
    apply: 'build',
    configResolved: (c) => void (outDir = c.build.outDir),
    generateBundle: (_o, bundle) => {
      id = createHash('sha256').update(Object.keys(bundle).sort().join('|')).digest('hex').slice(0, 10);
    },
    closeBundle: () => {
      const file = path.resolve(outDir, 'sw.js');
      const src = readFileSync(file, 'utf8');
      if (!src.includes('__BUILD_ID__')) throw new Error('sw.js-də __BUILD_ID__ tapılmadı');
      writeFileSync(file, src.replaceAll('__BUILD_ID__', id));
    },
  };
}

export default defineConfig(({ command, mode }) => {
  // Production build-i səhvən localhost API-yə bağlanmasın
  if (command === 'build' && mode === 'production' && !loadEnv(mode, process.cwd()).VITE_API_URL) {
    throw new Error('VITE_API_URL təyin olunmayıb (.env.production və ya hostinq mühit dəyişənlərində yazın)');
  }
  return { plugins: [react(), tailwindcss(), swBuildId()] };
});