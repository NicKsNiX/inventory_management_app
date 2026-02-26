import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import jsconfigPaths from 'vite-jsconfig-paths';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // ใช้เป็น "BASE PATH ของเว็บ" ไม่ใช่ API
  let APP_BASE = env.VITE_APP_BASE_NAME || '/';
  // บังคับให้มี / นำหน้าและปิดท้ายเสมอ
  if (!APP_BASE.startsWith('/')) APP_BASE = `/${APP_BASE}`;
  if (!APP_BASE.endsWith('/')) APP_BASE = `${APP_BASE}/`;

  const PORT = Number(env.VITE_DEV_PORT || 3333);

  return {
    base: APP_BASE,            // <--- สำคัญมากสำหรับ deploy ใต้โฟลเดอร์
    plugins: [react(), jsconfigPaths()],

    server: {
      open: true,
      host: true,
      port: PORT,
      allowedHosts: ['crm.tbkk.co.th', 'mnservices.tbkk.co.th'] // ใส่โดเมนที่ใช้ dev ได้ตามจริง
    },
    preview: { open: true, host: true },
    define: { global: 'window' }
  };
});
