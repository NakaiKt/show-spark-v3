import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    alias: {
      // 既定のエントリは import しただけで例外を投げるため、サーバー用の空モジュールに差し替える
      "server-only": fileURLToPath(
        new URL("./node_modules/server-only/empty.js", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // auth/auth0.ts を import するテストで、SDK が設定不足の警告を出さないようにする
    // 通信はしないため、ダミーの値で足りる。API_BASE_URL は送り先の確認に使う
    env: {
      APP_BASE_URL: "http://localhost:3000",
      AUTH0_DOMAIN: "example.auth0.com",
      AUTH0_CLIENT_ID: "test-client-id",
      AUTH0_CLIENT_SECRET: "test-client-secret",
      AUTH0_SECRET: "0".repeat(64),
      AUTH0_AUDIENCE: "https://api.example.com",
      API_BASE_URL: "http://api.test",
    },
    restoreMocks: true,
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: ["src/lib/**", "src/proxy.ts", "src/components/api-failure.tsx"],
      // shadcn の生成物
      exclude: ["src/lib/utils.ts"],
      thresholds: { lines: 70, functions: 70, branches: 70, statements: 70 },
    },
  },
});
