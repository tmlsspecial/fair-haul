import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // The app imports with "@/..." (see tsconfig.json). Tests that touch the database need the same shortcut.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
