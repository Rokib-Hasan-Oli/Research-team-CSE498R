import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // open http://<your-pc-ip>:5173 on a phone in the same Wi-Fi
    fs: { allow: ['..'] }, // ../shared holds the workbook data and the week schedule
    proxy: { '/api': 'http://localhost:5000' },
  },
});
