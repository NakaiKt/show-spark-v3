import "server-only";

// API 呼び出しの失敗を表す型
// 表示部品からも使うため、Auth0Client を作る index.ts とは分けている

/**
 * unauthorized: ログインし直せば直る
 * rejected: 4xx。再試行しても直らない
 * unavailable: 5xx・タイムアウト・通信失敗。再試行で直りうる
 */
export type ApiErrorKind = "unauthorized" | "rejected" | "unavailable";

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

/** 特定のステータスを意味のある戻り値に変えるときに使う（404 を null にする等） */
export const isApiError = (error: unknown, status: number): error is ApiError =>
  error instanceof ApiError && error.status === status;
