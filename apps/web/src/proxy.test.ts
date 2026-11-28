import { AccessTokenError } from "@auth0/nextjs-auth0/errors";
import type { SessionData } from "@auth0/nextjs-auth0/types";
import { NextRequest, NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth0 } from "@/lib/auth/auth0";
import { proxy } from "@/proxy";

const ORIGIN = "http://localhost:3000";

const SESSION: SessionData = {
  user: { sub: "google-oauth2|1" },
  tokenSet: { accessToken: "token", expiresAt: 0 },
  internal: { sid: "sid", createdAt: 0 },
};

const request = (path: string) => new NextRequest(new URL(path, ORIGIN));

/** リダイレクト先をパスとクエリで返す */
function redirectedTo(res: Response): string | null {
  const location = res.headers.get("location");
  if (!location) {
    return null;
  }
  const url = new URL(location);
  return `${url.pathname}${url.search}`;
}

function givenSession(session: SessionData | null) {
  vi.spyOn(auth0, "getSession").mockResolvedValue(session);
}

beforeEach(() => {
  vi.spyOn(auth0, "middleware").mockResolvedValue(NextResponse.next());
  vi.spyOn(auth0, "getAccessToken").mockResolvedValue({
    token: "token",
    expiresAt: 0,
  });
});

describe("ログイン必須の領域", () => {
  it("セッションが無ければ、戻り先を付けてログイン画面へ送る", async () => {
    givenSession(null);

    const res = await proxy(request("/apps/seasons?year=2026"));

    expect(redirectedTo(res)).toBe(
      `/auth/login?returnTo=${encodeURIComponent("/apps/seasons?year=2026")}`,
    );
  });

  it("セッションがあれば、レスポンスを渡してトークンを更新し、そのまま通す", async () => {
    givenSession(SESSION);
    const authResponse = NextResponse.next();
    vi.mocked(auth0.middleware).mockResolvedValue(authResponse);
    const req = request("/apps");

    const res = await proxy(req);

    // res を渡さないと、更新したトークンが cookie に保存されない
    expect(auth0.getAccessToken).toHaveBeenCalledWith(req, authResponse);
    expect(res).toBe(authResponse);
  });

  it("トークンを更新できなければ、/auth/login ではなく SDK のログインへ送る", async () => {
    // /auth/login はセッションがあるとホームへ戻すため、送るとループする
    givenSession(SESSION);
    vi.mocked(auth0.getAccessToken).mockRejectedValue(
      new AccessTokenError("failed_to_refresh_token", "refresh failed"),
    );

    const res = await proxy(request("/apps"));

    expect(redirectedTo(res)).toBe(
      `/api/auth/login?returnTo=${encodeURIComponent("/apps")}`,
    );
  });

  it("トークン以外の例外は握りつぶさない", async () => {
    givenSession(SESSION);
    const unexpected = new Error("unexpected");
    vi.mocked(auth0.getAccessToken).mockRejectedValue(unexpected);

    await expect(proxy(request("/apps"))).rejects.toBe(unexpected);
  });
});

describe("ログイン画面など", () => {
  it("セッションがあればホームへ戻す", async () => {
    givenSession(SESSION);

    const res = await proxy(request("/auth/login"));

    expect(redirectedTo(res)).toBe("/apps");
  });

  it("セッションが無ければそのまま通し、トークンは取得しない", async () => {
    givenSession(null);

    const res = await proxy(request("/auth/login"));

    expect(redirectedTo(res)).toBeNull();
    expect(auth0.getAccessToken).not.toHaveBeenCalled();
  });
});

describe("判定の対象外", () => {
  it.each([
    "/api/auth/callback",
    "/",
  ])("%s はセッションを読まずに通す", async (path) => {
    const getSession = vi.spyOn(auth0, "getSession");

    const res = await proxy(request(path));

    expect(redirectedTo(res)).toBeNull();
    expect(getSession).not.toHaveBeenCalled();
  });
});

describe("リダイレクト", () => {
  it("SDK が付けた cookie を引き継ぐ", async () => {
    // 引き継がないとセッションのローリング更新が失われる
    givenSession(null);
    const authResponse = NextResponse.next();
    authResponse.cookies.set("__session", "rolled");
    vi.mocked(auth0.middleware).mockResolvedValue(authResponse);

    const res = await proxy(request("/apps"));

    expect(res.cookies.get("__session")?.value).toBe("rolled");
  });
});
