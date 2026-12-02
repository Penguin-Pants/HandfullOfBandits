import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Node 24 V8 aborts a fork on Windows CI when experiment-cli.test.ts terminates worker threads
    // ("jit_page_->allocations_.erase(addr) == 1", nodejs/node#66366, fix backport nodejs/node#66376).
    // Remove this flag when the pinned Node 24 patch carries that fix.
    execArgv: ["--no-wasm-code-gc"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "test/**/*.test.ts"],
  },
});
