import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { adminApi } from './scripts/admin-api.mjs'

export default defineConfig({
  plugins: [react(), tailwindcss(), adminApi()],
  server: { host: '127.0.0.1', port: 5305 },
  preview: { host: '127.0.0.1', port: 4173 },
})
