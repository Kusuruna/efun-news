import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import tsconfigPaths from 'vite-tsconfig-paths'

// Windows: a lowercase drive (c:\ vs C:\) makes Node load React twice → "Invalid hook call" in SSR.
const root = process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase())
process.chdir(root)

export default defineConfig({
  root,
  server: { port: 3000, allowedHosts: ['.trycloudflare.com'] }, // quick-tunnel previews
  plugins: [tsconfigPaths(), tailwindcss(), tanstackStart(), viteReact()],
})
