import {
  AuthorizationError,
  MissingStateError,
  OAuth2Error,
} from "@auth0/nextjs-auth0/errors";
import type { SessionData } from "@auth0/nextjs-auth0/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { syncMe } from "@/lib/api/me";
import { ApiError } from "@/lib/api-client/errors";
import { handleCallback } from "@/lib/auth/callback";
import { USER_SYNC_FAILED } from "@/lib/auth/routes";

// 依存するモジュールを丸ごと差し替える見本
// API の呼び出し方は me.test.ts で確かめているため、ここでは結果だけを決める
vi.mock("@/lib/api/me", () => ({ syncMe: vi.fn() }));

const BASE = "http://localhost:3000";
const CTX = { appBaseUrl: BASE };

const SESSION: SessionData = {
  user: { sub: "google-oauth2|1" },
  tokenSet: { accessToken: "fresh-token", expiresAt: 0 },
  internal: { sid: "sid", createdAt: 0 },
};

/** リダイレクト先を URL で返す */
function redirectedTo(res: Response): URL {
  const location = res.headers.get("location");
  if (!location) {
    throw new Error("リダイレクトではありません");
  }
  return new URL(location);
}

beforeEach(() => {
  vi.mocked(syncMe).mockReset();
  // 失敗の経路では原因をログに出すため、テストの出力を汚さないよう黙らせる
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("handleCallback", () => {
  it("同期できたら戻り先へ送る", async () => {
    vi.mocked(syncMe).mockResolvedValue({
      id: "00000000-0000-0000-0000-000000000001",
      sub: "google-oauth2|1",
      email: "user@example.com",
      name: null,
      picture: null,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      last_login_at: "2026-01-01T00:00:00Z",
    });

    const res = await handleCallback(
      null,
      { ...CTX, returnTo: "/apps/seasons" },
      SESSION,
    );

    expect(syncMe).toHaveBeenCalledWith("fresh-token");
    expect(redirectedTo(res).pathname).toBe("/apps/seasons");
  });

  it("同期に失敗したら、ログアウトを経由して /auth/error へ戻す", async () => {
    // 直接 /auth/error へ送ると app_user の無いセッションが残る
    vi.mocked(syncMe).mockRejectedValue(
      new ApiError("unavailable", "PUT /me: 500", { status: 500 }),
    );

    const res = await handleCallback(null, CTX, SESSION);

    const to = redirectedTo(res);
    expect(to.pathname).toBe("/api/auth/logout");
    const returnTo = new URL(to.searchParams.get("returnTo") ?? "");
    expect(returnTo.pathname).toBe("/auth/error");
    expect(returnTo.searchParams.get("reason")).toBe(USER_SYNC_FAILED);
  });

  it("セッションにトークンが無ければ、API を呼ばずに失敗として扱う", async () => {
    const res = await handleCallback(null, CTX, null);

    expect(syncMe).not.toHaveBeenCalled();
    expect(redirectedTo(res).pathname).toBe("/api/auth/logout");
  });

  it("Action の deny は、description を reason にして /auth/error へ送る", async () => {
    const error = new AuthorizationError({
      cause: new OAuth2Error({
        code: "access_denied",
        message: "registration_closed",
      }),
    });

    const res = await handleCallback(error, CTX, null);

    const to = redirectedTo(res);
    expect(to.pathname).toBe("/auth/error");
    expect(to.searchParams.get("reason")).toBe("registration_closed");
    expect(syncMe).not.toHaveBeenCalled();
  });

  it("それ以外の SDK のエラーは、code を reason にする", async () => {
    const res = await handleCallback(new MissingStateError(), CTX, null);

    expect(redirectedTo(res).searchParams.get("reason")).toBe(
      new MissingStateError().code,
    );
  });
});
