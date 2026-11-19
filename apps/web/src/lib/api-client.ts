import "server-only";

import type { paths } from "@api-types/schema";
import createClient from "openapi-fetch";

/**
 * API の型付きクライアント。
 *
 * パス・レスポンスの型は生成物（packages/api-types）だけを使い、ここでは手書きしない。
 * アクセストークンをブラウザへ渡さないため、サーバー側（Server Component 等）専用とする。
 *
 * トークンは呼び出し側から受け取る。ログイン直後（onCallback）はまだ cookie にセッションが無く、
 * auth0.getAccessToken() では取れないため。auth0.ts との循環参照も避けられる。
 */

function requireApiBaseUrl(): string {
  const baseUrl = process.env.API_BASE_URL;
  if (!baseUrl) {
    throw new Error("API_BASE_URL が未設定です");
  }
  return baseUrl;
}

/** アクセストークンを Authorization ヘッダに載せたクライアントを作る */
export function createApiClient(accessToken: string) {
  return createClient<paths>({
    baseUrl: requireApiBaseUrl(),
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
