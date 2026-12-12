import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const localServer = {
  host: '127.0.0.1',
  strictPort: true,
  cors: false,
  proxy: {
    '^/api(?:/|$)': {
      target: 'http://127.0.0.1:8000',
      proxyTimeout: 8_000,
    },
  },
}

export default defineConfig({
  plugins: [react()],
  server: {
    ...localServer,
    port: 3000,
    fs: { allow: [fileURLToPath(new URL('.', import.meta.url))] },
  },
  preview: { ...localServer, port: 4173 },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
  },
})
