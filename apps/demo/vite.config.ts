import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const rootPath = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@selffill/spec": rootPath("../../packages/spec/src/index.ts"),
      "@selffill/crypto": rootPath("../../packages/crypto/src/index.ts"),
      "@selffill/registry": rootPath("../../packages/registry/src/index.ts"),
      "@selffill/vault-local": rootPath("../../packages/vault-local/src/index.ts"),
      "@selffill/runtime": rootPath("../../packages/runtime/src/index.ts"),
      "@selffill/elements": rootPath("../../packages/elements/src/index.ts"),
      "@selffill/ipfs": rootPath("../../packages/ipfs/src/index.ts")
    }
  }
});
