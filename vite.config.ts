import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    resolve: { alias: { "@": fileURLToPath(new URL("./web", import.meta.url)) } },
    server: {
      port: Number(process.env.DEV_WEB_PORT || 5173),
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:" + (process.env.DEV_API_PORT || env.PORT || 4000) },
    },
  };
});
