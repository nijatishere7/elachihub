import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ command, mode }) => {
  // Production build-i səhvən localhost API-yə bağlanmasın
  if (command === 'build' && mode === 'production' && !loadEnv(mode, process.cwd()).VITE_API_URL) {
    throw new Error('VITE_API_URL təyin olunmayıb (.env.production və ya hostinq mühit dəyişənlərində yazın)');
  }
  return { plugins: [react(), tailwindcss()] };
});