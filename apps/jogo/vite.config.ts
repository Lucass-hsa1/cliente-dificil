import preact from "@preact/preset-vite";
import { defineConfig } from "vite";
export default defineConfig({ base: "./", plugins: [preact()], server: { port: 5185, host: "127.0.0.1" }, preview: { port: 5186, host: "127.0.0.1" } });
