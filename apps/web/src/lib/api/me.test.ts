import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMe, type Me, syncMe } from "@/lib/api/me";
import { ApiError } from "@/lib/api-client/errors";
import { auth0 } from "@/lib/auth/auth0";
import { sentRequest, stubFetch } from "@/test/stub-fetch";

// lib/api/<リソース>.test.ts の見本
// トークン・タイムアウト・失敗の分類は lib/api-client/ のテストで確かめている
// ここには、このリソースだけの意味づけ（呼ぶエンドポイント、404 を null にする等）だけを書く

const ME: Me = {
  id: "00000000-0000-0000-0000-000000000001",
  sub: "google-oauth2|1",
  email: "user@example.com",
  name: "テスト ユーザー",
  picture: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  last_login_at: "2026-01-01T00:00:00Z",
};

/** 送ったリクエストを「GET /me」の形にする */
const endpointOf = (request: Request) =>
  `${request.method} ${new URL(request.url).pathname}`;

beforeEach(() => {
  vi.spyOn(auth0, "getAccessToken").mockResolvedValue({
    token: "session-token",
    expiresAt: 0,
  });
});

describe("getMe", () => {
  it("GET /me の結果を返す", async () => {
    // Arrange
    const fetchMock = stubFetch(Response.json(ME));

    // Act
    const me = await getMe();

    // Assert
    expect(me).toEqual(ME);
    expect(endpointOf(sentRequest(fetchMock))).toBe("GET /me");
  });

  it("404 なら未登録として null を返す", async () => {
    stubFetch(Response.json({ detail: "User not found" }, { status: 404 }));

    await expect(getMe()).resolves.toBeNull();
  });

  it("404 以外の失敗は、そのまま投げる", async () => {
    stubFetch(Response.json({ detail: "forbidden" }, { status: 403 }));

    await expect(getMe()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("syncMe", () => {
  it("引数のトークンで PUT /me を呼び、結果を返す", async () => {
    const fetchMock = stubFetch(Response.json(ME));

    const synced = await syncMe("explicit-token");

    expect(synced).toEqual(ME);
    const request = sentRequest(fetchMock);
    expect(endpointOf(request)).toBe("PUT /me");
    expect(request.headers.get("Authorization")).toBe("Bearer explicit-token");
  });

  it("404 も null にせず投げる", async () => {
    // getMe と違い、どの失敗も意味のある戻り値にしない
    stubFetch(Response.json({ detail: "not found" }, { status: 404 }));

    await expect(syncMe("explicit-token")).rejects.toMatchObject({
      status: 404,
    });
  });
});
