import { defineConfig } from 'vite'

// 所有静态资源使用相对路径，便于部署到服务器子目录。
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
})
