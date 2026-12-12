import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' so the build loads inside the Android WebView (https://appassets.sara/) and from any folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { environment: 'node', testTimeout: 30_000 }, // the first question in each test file teaches Sara every topic
})
