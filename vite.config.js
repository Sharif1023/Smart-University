import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    resolve: { alias: { "@": fileURLToPath(new URL("./web", import.meta.url)) } },
    server: {
      port: 5173,
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:" + (env.PORT || 4000) },
    },
  };
});
