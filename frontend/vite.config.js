import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Ruta base donde responderá la aplicación en el servidor (http://192.168.3.35:8086/retail-analytics/)
  base: '/retail-analytics/',

  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    // Genera manifiesto para integración con servidores web si fuera necesario
    manifest: true,
    // Asegura la compatibilidad de módulos ES en Windows Server
    target: 'es2015',
  },

  // Configuración para desarrollo local (npm run dev)
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        //target: 'http://127.0.0.1:8002', // Backend Retail Analytics en puerto 8002
        target: 'http://omnistock_backend:8002',
        changeOrigin: true,
      },
    },
  },
});
