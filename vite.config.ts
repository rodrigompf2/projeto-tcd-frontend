import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    base: '/filaviva/',
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/filaviva/api': {
          target: env.VITE_API_PROXY_TARGET || 'http://localhost:3000',
          changeOrigin: true,
          ws: true,
          rewrite: path => path.replace(/^\/filaviva\/api/, ''),
        },
      },
    },
  }
})
