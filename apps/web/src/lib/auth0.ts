import { AuthorizationError } from "@auth0/nextjs-auth0/errors";
import { Auth0Client } from "@auth0/nextjs-auth0/server";
import type { SessionData } from "@auth0/nextjs-auth0/types";
import { NextResponse } from "next/server";
import { createApiClient } from "@/lib/api-client";

/** ログイン後の規定パス */
export const HOME_PATH = "/apps";
/** ログイン前の規定パス */
export const LOGIN_PATH = "/auth/login";

export const SDK_LOGIN_PATH = "/api/auth/login";
export const SDK_LOGOUT_PATH = "/api/auth/logout";

/** ログイン時のユーザー同期（PUT /me）に失敗したときの /auth/error の reason */
export const USER_SYNC_FAILED = "user_sync_failed";

/**
 * ログイン成立時に PUT /me を呼び、app_user を作成・更新する。
 * 成功したら true、失敗したら原因をサーバーログに残して false を返す。
 */
async function syncUser(session: SessionData | null): Promise<boolean> {
  const token = session?.tokenSet.accessToken;
  if (!token) {
    console.error("[auth0] PUT /me: セッションにアクセストークンがありません");
    return false;
  }

  try {
    const { response } = await createApiClient(token).PUT("/me");
    if (!response.ok) {
      console.error(
        `[auth0] PUT /me が失敗しました（status: ${response.status}）`,
      );
    }
    return response.ok;
  } catch (error: unknown) {
    console.error("[auth0] PUT /me を呼べませんでした", error);
    return false;
  }
}

/**
 * ユーザー同期に失敗したときの応答。
 * SDK は onCallback の戻り値にもセッション cookie を付けるため、/auth/error へ直接飛ばすと
 * 「ログイン済みだが app_user が無い」状態が残る。ログアウトを経由してセッションを捨ててから戻す。
 * returnTo は Auth0 の Allowed Logout URLs にクエリ込みで完全一致登録が必要。
 */
function buildSyncFailedResponse(base: string): NextResponse {
  const errorUrl = new URL("/auth/error", base);
  errorUrl.searchParams.set("reason", USER_SYNC_FAILED);

  const logoutUrl = new URL(SDK_LOGOUT_PATH, base);
  logoutUrl.searchParams.set("returnTo", errorUrl.toString());
  return NextResponse.redirect(logoutUrl);
}

export const auth0 = new Auth0Client({
  routes: {
    login: SDK_LOGIN_PATH,
    logout: SDK_LOGOUT_PATH,
    callback: "/api/auth/callback",
    backChannelLogout: "/api/auth/backchannel-logout",
    profile: "/api/auth/profile",
    accessToken: "/api/auth/access-token",
  },

  authorizationParameters: {
    // audience を設定してアクセストークンをJWTにする
    audience: process.env.AUTH0_AUDIENCE,
    // Universal Login の IdP 選択を飛ばして Google へ直行する
    connection: "google-oauth2",
    // 既定値と同じだが、offline_access を落とすと再ログインを強いられるため明示する
    scope: "openid profile email offline_access",
  },

  async onCallback(error, ctx, session) {
    const base = ctx.appBaseUrl ?? process.env.APP_BASE_URL!;

    if (error) {
      const url = new URL("/auth/error", base);
      // Action の deny は access_denied + description に理由が入る
      const reason =
        error instanceof AuthorizationError ? error.cause.message : error.code;
      url.searchParams.set("reason", reason ?? "unknown");
      return NextResponse.redirect(url);
    }

    // app_user が無いまま進むと GET /me が 404 になるため、同期できなければログイン失敗扱いにする
    if (!(await syncUser(session))) {
      return buildSyncFailedResponse(base);
    }

    return NextResponse.redirect(new URL(ctx.returnTo ?? HOME_PATH, base));
  },
});

/**
 * ログアウト後にログイン画面へ戻す絶対URL。
 * SDK が post_logout_redirect_uri にそのまま渡すため絶対URLである必要があり、
 * かつ Auth0 の Allowed Logout URLs に完全一致で登録されていなければならない。
 */
export function buildLogoutReturnTo(): string {
  const base = process.env.APP_BASE_URL;
  if (!base) {
    throw new Error("APP_BASE_URL が未設定です");
  }
  return new URL(LOGIN_PATH, base).toString();
}
