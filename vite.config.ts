import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// Relative base so the same build works on GitHub Pages (/airlock-habitat-layout/), Cloudflare Pages and file hosting.
export default defineConfig({
  base: './',
  plugins: [react()],
})
