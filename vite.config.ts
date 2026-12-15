import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// GitHub Pages отдаёт сайт из подпапки /imoney/, поэтому base нужен и при сборке, и локально.
export default defineConfig({
  base: '/imoney/',
  plugins: [react()],
})
