import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const packagePath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  test: {
    environment: "happy-dom",
    globals: true,
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
    setupFiles: ["./vitest.setup.ts"]
  },
  resolve: {
    alias: {
      "@selffill/spec": packagePath("./packages/spec/src/index.ts"),
      "@selffill/crypto": packagePath("./packages/crypto/src/index.ts"),
      "@selffill/registry": packagePath("./packages/registry/src/index.ts"),
      "@selffill/vault-local": packagePath("./packages/vault-local/src/index.ts"),
      "@selffill/runtime": packagePath("./packages/runtime/src/index.ts"),
      "@selffill/elements": packagePath("./packages/elements/src/index.ts"),
      "@selffill/ipfs": packagePath("./packages/ipfs/src/index.ts")
    }
  }
});
