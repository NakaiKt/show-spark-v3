import "server-only";

import { AccessTokenError } from "@auth0/nextjs-auth0/errors";
import { ApiError, type ApiErrorKind } from "@/lib/api-client/errors";

// 失敗を ApiError に変える純関数
// api-client の内部実装。外からの import は Biome で禁止している

const UNAUTHORIZED = 401;
const SERVER_ERROR_MIN = 500;

function kindOfStatus(status: number): ApiErrorKind {
  if (status === UNAUTHORIZED) {
    return "unauthorized";
  }
  return status >= SERVER_ERROR_MIN ? "unavailable" : "rejected";
}

/** detail はサーバーログで原因を追えるようメッセージに含める */
export function fromResponse(
  label: string,
  status: number,
  body: unknown,
): ApiError {
  const detail =
    body && typeof body === "object" && "detail" in body
      ? ` ${JSON.stringify(body.detail)}`
      : "";
  return new ApiError(
    kindOfStatus(status),
    `${label} が失敗しました（status: ${status}）${detail}`,
    { status },
  );
}

/**
 * 送信前と通信中の失敗を ApiError にする
 * 想定外の例外（設定漏れなど）は握りつぶさないよう、そのまま返す
 */
export function fromThrown(label: string, error: unknown): unknown {
  if (error instanceof AccessTokenError) {
    return new ApiError("unauthorized", `${label}: ${error.code}`, {
      cause: error,
    });
  }
  // AbortSignal.timeout は TimeoutError、fetch の通信失敗は TypeError を投げる
  const isTimeout =
    error instanceof DOMException && error.name === "TimeoutError";
  if (isTimeout || error instanceof TypeError) {
    return new ApiError("unavailable", `${label}: ${error.message}`, {
      cause: error,
    });
  }
  return error;
}
