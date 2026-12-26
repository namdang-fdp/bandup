import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
  {
    rules: {
      "react/no-danger": "error",
    },
  },
  {
    files: [
      "src/components/safe-html.tsx",
      "src/features/blog/components/json-ld.tsx",
    ],
    rules: { "react/no-danger": "off" },
  },
]);
