import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ command, mode }) => {
  if (command === 'build') {
    const fileEnv = loadEnv(mode, process.cwd(), '');
    const apiBaseUrl = (process.env.VITE_API_BASE_URL || fileEnv.VITE_API_BASE_URL || '').trim();
    if (!apiBaseUrl) {
      throw new Error(
        'VITE_API_BASE_URL is required for production builds (for example https://<your-render-service>.onrender.com/api).',
      );
    }
    if (!/^https?:\/\/\S+$/i.test(apiBaseUrl)) {
      throw new Error('VITE_API_BASE_URL must be an absolute http(s) URL including /api.');
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
    },
  };
});
