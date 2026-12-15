import { defineConfig } from "prisma/config";

// Prisma 7 .env dosyasını kendisi yüklemez; Node'un yerleşik yükleyicisi kullanılır (ek paket yok).
try {
  process.loadEnvFile(".env");
} catch {
  // .env yoksa ortamdaki değişkenler kullanılır (örn. CI).
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL },
});
