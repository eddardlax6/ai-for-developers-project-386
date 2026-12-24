import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  appType: "mpa",
  build: {
    rollupOptions: {
      input: [
        fileURLToPath(new URL("./index.html", import.meta.url)),
        fileURLToPath(new URL("./meetings.html", import.meta.url)),
      ],
    },
  },
  server: {
    proxy: { "/api": process.env.API_ORIGIN ?? "http://127.0.0.1:8080" },
  },
});
