import "server-only";

import { AccessTokenError } from "@auth0/nextjs-auth0/errors";

/**
 * unauthorized: ログインし直せば直る
 * rejected: 4xx。再試行しても直らない
 * unavailable: 5xx・タイムアウト・通信失敗。再試行で直りうる
 */
export type ApiErrorKind = "unauthorized" | "rejected" | "unavailable";

const UNAUTHORIZED = 401;
const SERVER_ERROR_MIN = 500;

/** 本番では Error の中身がブラウザへ渡らないため、表示の分岐はサーバー側でこれを見て行う */
export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;

  constructor(
    kind: ApiErrorKind,
    message: string,
    options: { status?: number; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = options.status;
  }
}

function kindOfStatus(status: number): ApiErrorKind {
  if (status === UNAUTHORIZED) {
    return "unauthorized";
  }
  return status >= SERVER_ERROR_MIN ? "unavailable" : "rejected";
}

/** detail はサーバーログで原因を追えるようメッセージに含める */
export function fromResponse(
  label: string,
  response: Response,
  body: unknown,
): ApiError {
  const detail =
    body && typeof body === "object" && "detail" in body
      ? ` ${JSON.stringify(body.detail)}`
      : "";
  return new ApiError(
    kindOfStatus(response.status),
    `${label} が失敗しました（status: ${response.status}）${detail}`,
    { status: response.status },
  );
}

/**
 * 送信前と通信中の失敗を ApiError にする
 * 想定外の例外（設定漏れなど）はそのまま返す
 */
function fromThrown(label: string, error: unknown): unknown {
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

/** createApiClient() の呼び出しを包み、投げられた例外を分類する */
export async function send<T>(
  label: string,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error: unknown) {
    throw fromThrown(label, error);
  }
}
