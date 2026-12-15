import "server-only";
import path from "node:path";
import { getEnv } from "@/lib/env";
import { createLocalStorage } from "./local";
import type { StorageProvider } from "./types";

export * from "./types";

let instance: StorageProvider | undefined;

/** Ortam ayarına göre depolama sürücüsünü döndürür (şimdilik yalnızca yerel disk). */
export function getStorage(): StorageProvider {
  if (!instance) {
    const env = getEnv();
    instance = createLocalStorage(path.resolve(/*turbopackIgnore: true*/ process.cwd(), env.STORAGE_LOCAL_DIR));
  }
  return instance;
}
