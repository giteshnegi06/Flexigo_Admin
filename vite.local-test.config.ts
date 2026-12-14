// Temporary: admin on :5174 using the local backend through a proxy (deleted after testing).
import { defineConfig, mergeConfig } from "vite";
import base from "./vite.config";
export default mergeConfig(base, defineConfig({ server: { port: 5174, strictPort: true, proxy: { "/api": { target: "http://localhost:4000", configure: (p) => p.on("proxyReq", (r) => r.setHeader("origin", "http://localhost:5173")) } } } }));
