import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/exceljs')) return 'export-xlsx';
          if (id.includes('node_modules/docx')) return 'export-docx';
          if (id.includes('node_modules/jspdf')) return 'export-pdf';
          if (id.includes('node_modules/jszip')) return 'export-zip';
          if (id.includes('node_modules/@xyflow')) return 'vendor-flow';
          if (id.includes('node_modules/react') || id.includes('node_modules/zustand')) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
});
