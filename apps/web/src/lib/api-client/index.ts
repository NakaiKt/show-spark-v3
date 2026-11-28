import "server-only";

import type { paths } from "@api-types/schema";
import createClient, { type Middleware } from "openapi-fetch";
import { fromResponse, fromThrown } from "@/lib/api-client/convert";
import { auth0 } from "@/lib/auth/auth0";

/**
 * 生成した型付きの API クライアント
 * トークンをブラウザに渡さないためサーバー専用
 * 呼んでよいのは lib/api/<リソース>.ts だけ（Biome で強制）
 *
 * 全 API に共通する処理（トークン・タイムアウト・失敗の ApiError への変換）はここに集める
 * lib/api/<リソース>.ts に書き足すと、書き忘れた API だけ挙動が変わるため
 * 失敗の型は errors.ts から import する。ここを import すると Auth0Client が作られるため
 *
 * 循環 import がここで1本だけある
 * auth/auth0.ts → auth/callback.ts → lib/api/me.ts → ここ → auth/auth0.ts
 * ログイン直後の処理が API を呼び、API がログインのセッションを使うため避けられない
 * 互いに関数の中でしか参照しないため成立する。トップレベルで auth0 を使わないこと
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

/** ログやエラーメッセージで、どの呼び出しが失敗したか分かるようにする */
const labelOf = (request: Request): string =>
  `${request.method} ${new URL(request.url).pathname}`;

function attachAccessToken(explicitToken?: string): Middleware {
  return {
    async onRequest({ request }) {
      try {
        const token = explicitToken ?? (await auth0.getAccessToken()).token;
        request.headers.set("Authorization", `Bearer ${token}`);
        return request;
      } catch (error: unknown) {
        throw fromThrown(labelOf(request), error);
      }
    },
  };
}

/** 2xx 以外の応答と通信の失敗を ApiError にする */
const throwApiError: Middleware = {
  async onResponse({ request, response }) {
    if (response.ok) {
      return;
    }
    const text = await response.clone().text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      // detail を取り出せないだけなので、本文はそのまま渡す
    }
    throw fromResponse(labelOf(request), response.status, body);
  },
  onError({ request, error }) {
    const converted = fromThrown(labelOf(request), error);
    return converted instanceof Error ? converted : undefined;
  },
};

/**
 * API が応答しないと読み込み中やログイン完了のまま止まるため打ち切る
 * Neon のコールドスタートを待てる長さにする
 */
const REQUEST_TIMEOUT_MS = 10_000;

/** 計時は signal の作成時に始まるため、リクエストごとに作る */
const fetchWithTimeout = (request: Request): Promise<Response> =>
  fetch(request, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

/** 失敗はすべて ApiError として投げる */
export function createApiClient({ accessToken }: ApiClientOptions = {}) {
  const client = createClient<paths>({
    baseUrl: requireApiBaseUrl(),
    fetch: fetchWithTimeout,
  });
  client.use(attachAccessToken(accessToken), throwApiError);
  return client;
}

/**
 * 応答の本文を取り出す
 * 失敗は createApiClient() が投げるため、ここに来るのは 2xx だけ
 */
export async function unwrap<T>(pending: Promise<{ data?: T }>): Promise<T> {
  const { data } = await pending;
  if (data === undefined) {
    throw new Error("API の応答に本文がありません");
  }
  return data;
}
