import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { seoPlugin } from './config/seo';

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    seoPlugin({ ...loadEnv(mode, process.cwd(), ''), ...process.env }),
  ],
}));
