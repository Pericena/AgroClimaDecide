import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// El .env vive en la raíz del proyecto (../.env).
// VITE_BASE permite publicar en una subcarpeta (por ejemplo GitHub Pages: /AgroClimaDecide/).
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  envDir: '..',
  server: { host: true },
  build: {
    rollupOptions: {
      // Dos páginas: la landing pública (SEO) y la app (PWA)
      input: {
        landing: resolve(__dirname, 'index.html'),
        app: resolve(__dirname, 'app/index.html'),
      },
    },
  },
})
