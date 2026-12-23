import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Checks against the live Warcraft Logs API, kept out of `npm test`: they need
// keys, spend a few dozen API points and depend on real guilds. Run them with
// `npm run check-wcl-live`; scripts/wcl-guild.live.ts says what they prove.
const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": root.replace(/\/$/, "") },
  },
  test: {
    environment: "node",
    include: ["scripts/**/*.live.ts"],
    testTimeout: 60_000,
  },
});
