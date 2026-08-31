import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      allowedHosts: ['.loca.lt'],
      host: true,
    },
    build: {
      // The face-analysis route contains an on-device ML runtime and is now isolated
      // behind a lazy route. Keep warnings focused on chunks larger than that runtime.
      chunkSizeWarningLimit: 1500,
    },
});
