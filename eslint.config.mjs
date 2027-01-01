import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}", "lib/**/*.{ts,tsx}"],
    rules: {
      // One plain import puts the whole SDK back in front of every page.
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          name: "posthog-js",
          message: 'Import posthog from "@/lib/analytics". The SDK loads once the page is up.',
          allowTypeImports: true,
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // GSD / agent tooling — not application code (Phase 3 gate fix)
    ".claude/**",
    ".codex/**",
    ".agents/**",
    ".gsd/**",
    ".impeccable/**",
    ".planning/**",
  ]),
]);

export default eslintConfig;
