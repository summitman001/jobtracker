import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Modüller yalnızca birbirinin index.ts dosyasından (genel API) içe aktarabilir.
  {
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/modules/*/*"], message: "Başka bir modülün iç dosyasını değil, @/modules/<modül> (index.ts) genel API'sini kullanın." }] }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
  ]),
]);

export default eslintConfig;
