import { AccessTokenError } from "@auth0/nextjs-auth0/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient, unwrap } from "@/lib/api-client";
import { ApiError } from "@/lib/api-client/errors";
import { auth0 } from "@/lib/auth/auth0";
import { sentRequest, stubFetch } from "@/test/stub-fetch";

// 全 API に共通する処理（トークン・タイムアウト・失敗の変換）を確かめる
// どのエンドポイントでも同じ処理を通るため、型のある GET /me を代表に使う

const SESSION_TOKEN = "session-token";

/** 失敗を受け取る */
async function catchError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error: unknown) {
    return error;
  }
  throw new Error("失敗するはずが成功しました");
}

beforeEach(() => {
  vi.spyOn(auth0, "getAccessToken").mockResolvedValue({
    token: SESSION_TOKEN,
    expiresAt: 0,
  });
});

describe("リクエスト", () => {
  it("セッションのトークンを Authorization ヘッダに付ける", async () => {
    const fetchMock = stubFetch(Response.json({}));

    await createApiClient().GET("/me");

    const request = sentRequest(fetchMock);
    expect(request.url).toBe("http://api.test/me");
    expect(request.headers.get("Authorization")).toBe(
      `Bearer ${SESSION_TOKEN}`,
    );
  });

  it("トークンを明示すれば、セッションからは取得しない", async () => {
    const fetchMock = stubFetch(Response.json({}));

    await createApiClient({ accessToken: "explicit-token" }).GET("/me");

    expect(sentRequest(fetchMock).headers.get("Authorization")).toBe(
      "Bearer explicit-token",
    );
    expect(auth0.getAccessToken).not.toHaveBeenCalled();
  });

  it("リクエストごとに新しい 10 秒のタイムアウトを付ける", async () => {
    // 本文は1回しか読めないため、呼び出しごとに応答を作る
    const fetchMock = stubFetch(Response.json({}));
    fetchMock.mockImplementation(async () => Response.json({}));
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");

    const client = createApiClient();
    await client.GET("/me");
    await client.GET("/me");

    // 共有の signal だと、一度切れた後の呼び出しがすべて即失敗する
    expect(timeoutSpy).toHaveBeenCalledTimes(2);
    expect(timeoutSpy).toHaveBeenCalledWith(10_000);
    const [first, second] = fetchMock.mock.calls.map(
      ([, init]) => init?.signal,
    );
    expect(first).toBeInstanceOf(AbortSignal);
    expect(first).not.toBe(second);
  });
});

describe("失敗の変換", () => {
  it("2xx 以外は、どの呼び出しかと detail を含む ApiError にする", async () => {
    stubFetch(Response.json({ detail: "DB timeout" }, { status: 500 }));

    const error = await catchError(createApiClient().GET("/me"));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      kind: "unavailable",
      status: 500,
      message: 'GET /me が失敗しました（status: 500） "DB timeout"',
    });
  });

  it("本文が JSON でなくても ApiError にする", async () => {
    stubFetch(new Response("Bad Gateway", { status: 502 }));

    const error = await catchError(createApiClient().GET("/me"));

    expect(error).toMatchObject({ kind: "unavailable", status: 502 });
  });

  it("トークンを取得できなければ unauthorized にし、API を呼ばない", async () => {
    vi.mocked(auth0.getAccessToken).mockRejectedValue(
      new AccessTokenError("failed_to_refresh_token", "refresh failed"),
    );
    const fetchMock = stubFetch(Response.json({}));

    const error = await catchError(createApiClient().GET("/me"));

    expect(error).toMatchObject({ kind: "unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("通信の失敗は unavailable にする", async () => {
    const thrown = new DOMException("timed out", "TimeoutError");
    stubFetch(thrown);

    const error = await catchError(createApiClient().GET("/me"));

    expect(error).toMatchObject({ kind: "unavailable", cause: thrown });
  });

  it("トークン以外の想定外の例外は、そのまま投げる", async () => {
    const thrown = new Error("unexpected");
    vi.mocked(auth0.getAccessToken).mockRejectedValue(thrown);
    stubFetch(Response.json({}));

    await expect(createApiClient().GET("/me")).rejects.toBe(thrown);
  });
});

describe("unwrap", () => {
  it("本文を返す", async () => {
    const pending = Promise.resolve({ data: { id: 1 } });

    await expect(unwrap(pending)).resolves.toEqual({ id: 1 });
  });

  it("本文が無ければ例外にする", async () => {
    await expect(unwrap(Promise.resolve({}))).rejects.toThrow(
      "API の応答に本文がありません",
    );
  });
});
