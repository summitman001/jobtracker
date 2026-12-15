import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // "server-only" yalnızca Next derleyicisinde anlamlıdır; testte boş modül.
      "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "node",
    // Entegrasyon dosyaları aynı test veritabanını temizler; birbirine karışmasın diye sırayla çalışır.
    fileParallelism: false,
    testTimeout: 20_000,
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
