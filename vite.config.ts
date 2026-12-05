import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // 开发时把 /api 转给本地服务器（先跑 node server/server.mjs）
  server: { port: 5173, host: true, proxy: { '/api': process.env.LJSQ_API || 'http://127.0.0.1:3000' } },
  base: './',
})
