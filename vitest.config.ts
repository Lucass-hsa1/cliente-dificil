import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["packages/*/testes/**/*.teste.ts"], maxWorkers: 2 } });
