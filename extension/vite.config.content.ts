import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env': {}
  },
  build: {
    emptyOutDir: false, // Don't delete the dist folder created by the main build
    lib: {
      entry: resolve(__dirname, 'src/content/index.tsx'),
      name: 'ActivateFellowContent',
      formats: ['iife'],
      fileName: () => 'assets/content.js',
    },
    rollupOptions: {
      output: {
        extend: true,
        assetFileNames: 'assets/[name].[ext]',
      },
    },
  },
})
