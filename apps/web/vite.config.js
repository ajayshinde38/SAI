import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  envDir: '../..',
  plugins: [react(), tailwindcss()],
  server: {
    headers: {
      'Permissions-Policy': 'camera=(), microphone=(self)',
    },
  },
  preview: {
    headers: {
      'Permissions-Policy': 'camera=(), microphone=(self)',
    },
  },
});
