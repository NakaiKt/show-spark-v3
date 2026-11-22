import "server-only";

import type { paths } from "@api-types/schema";
import createClient, { type Middleware } from "openapi-fetch";
import { auth0 } from "@/lib/auth0";

/**
 * 生成した型付きの API クライアント
 * トークンをブラウザに渡さないためサーバー専用
 *
 * auth0.ts → lib/api/me.ts → ここ → auth0.ts と循環 import している
 * 互いに関数の中でしか参照しないため成立する
 * トップレベルで auth0 を使わないこと
 */

interface ApiClientOptions {
  /**
   * 省略時はセッションから取得する
   * onCallback の時点ではセッションが cookie に無いため明示する
   */
  accessToken?: string;
}

function requireApiBaseUrl(): string {
  const baseUrl = process.env.API_BASE_URL;
  if (!baseUrl) {
    throw new Error("API_BASE_URL が未設定です");
  }
  return baseUrl;
}

/** セッションからの取得に失敗すると AccessTokenError が呼び出し元へ伝わる */
function attachAccessToken(explicitToken?: string): Middleware {
  return {
    async onRequest({ request }) {
      const token = explicitToken ?? (await auth0.getAccessToken()).token;
      request.headers.set("Authorization", `Bearer ${token}`);
      return request;
    },
  };
}

/**
 * API が応答しないと読み込み中やログイン完了のまま止まるため打ち切る
 * Neon のコールドスタートを待てる長さにする
 */
const REQUEST_TIMEOUT_MS = 10_000;

/** 計時は signal の作成時に始まるため、リクエストごとに作る */
const fetchWithTimeout = (request: Request): Promise<Response> =>
  fetch(request, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

export function createApiClient({ accessToken }: ApiClientOptions = {}) {
  const client = createClient<paths>({
    baseUrl: requireApiBaseUrl(),
    fetch: fetchWithTimeout,
  });
  client.use(attachAccessToken(accessToken));
  return client;
}
