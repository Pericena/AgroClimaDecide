import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// El .env vive en la raíz del proyecto (../.env)
export default defineConfig({
  plugins: [react()],
  envDir: '..',
  server: { host: true },
})
