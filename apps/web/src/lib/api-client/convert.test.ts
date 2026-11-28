import { AccessTokenError } from "@auth0/nextjs-auth0/errors";
import { describe, expect, it } from "vitest";
import { fromResponse, fromThrown } from "@/lib/api-client/convert";
import { ApiError } from "@/lib/api-client/errors";

// 失敗の分類は全 API で共通のため、ここで一度だけ確かめる
// lib/api/<リソース>.test.ts で同じことを繰り返さない

describe("fromResponse", () => {
  it.each([
    { status: 400, kind: "rejected" },
    { status: 401, kind: "unauthorized" },
    { status: 403, kind: "rejected" },
    { status: 404, kind: "rejected" },
    { status: 409, kind: "rejected" },
    { status: 422, kind: "rejected" },
    { status: 499, kind: "rejected" },
    { status: 500, kind: "unavailable" },
    { status: 503, kind: "unavailable" },
  ] as const)("$status は $kind", ({ status, kind }) => {
    const error = fromResponse("GET /x", status, null);

    expect(error.kind).toBe(kind);
    expect(error.status).toBe(status);
  });

  it("API の detail をメッセージに含める", () => {
    const error = fromResponse("GET /x", 500, { detail: "DB timeout" });

    expect(error.message).toBe(
      'GET /x が失敗しました（status: 500） "DB timeout"',
    );
  });

  it("detail が無い本文でも失敗しない", () => {
    const error = fromResponse("GET /x", 502, "<html>Bad Gateway</html>");

    expect(error.message).toBe("GET /x が失敗しました（status: 502）");
  });
});

describe("fromThrown", () => {
  it("トークンの取得失敗は unauthorized", () => {
    const thrown = new AccessTokenError("missing_session", "no session");

    const error = fromThrown("GET /x", thrown);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: "unauthorized", cause: thrown });
  });

  it.each([
    {
      name: "タイムアウト",
      thrown: new DOMException("timed out", "TimeoutError"),
    },
    { name: "通信失敗", thrown: new TypeError("fetch failed") },
  ])("$name は unavailable", ({ thrown }) => {
    expect(fromThrown("GET /x", thrown)).toMatchObject({
      kind: "unavailable",
      cause: thrown,
    });
  });

  it("想定外の例外は握りつぶさず、そのまま返す", () => {
    const thrown = new Error("API_BASE_URL が未設定です");

    expect(fromThrown("GET /x", thrown)).toBe(thrown);
  });
});
