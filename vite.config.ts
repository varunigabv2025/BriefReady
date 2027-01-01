import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
export default defineConfig(({ mode }) => ({
  base: mode === 'hosted' ? '/' : './',
  plugins: [react(), ...(mode === 'hosted' ? [] : [viteSingleFile()])],
  build: { target: 'es2022', outDir: mode === 'hosted' ? 'dist-hosted' : 'dist' },
}))
