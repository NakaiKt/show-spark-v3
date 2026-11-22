import { AuthorizationError } from "@auth0/nextjs-auth0/errors";
import { Auth0Client } from "@auth0/nextjs-auth0/server";
import type { OnCallbackHook, SessionData } from "@auth0/nextjs-auth0/types";
import { NextResponse } from "next/server";
import { syncMe } from "@/lib/api/me";

/** ログイン後の遷移先 */
export const HOME_PATH = "/apps";
/** 未ログイン時の遷移先 */
export const LOGIN_PATH = "/auth/login";

export const SDK_LOGIN_PATH = "/api/auth/login";
export const SDK_LOGOUT_PATH = "/api/auth/logout";

/** PUT /me 失敗時の /auth/error の reason */
export const USER_SYNC_FAILED = "user_sync_failed";

/** 失敗したら原因をログに残して false */
async function syncUser(session: SessionData | null): Promise<boolean> {
  const token = session?.tokenSet.accessToken;
  if (!token) {
    console.error("[auth0] PUT /me: セッションにアクセストークンがありません");
    return false;
  }

  try {
    await syncMe(token);
    return true;
  } catch (error: unknown) {
    console.error("[auth0] ユーザー情報を同期できませんでした", error);
    return false;
  }
}

/**
 * SDK は onCallback の戻り値にもセッション cookie を付ける
 * /auth/error へ直接飛ばすと app_user の無いセッションが残るため、ログアウトを経由する
 * returnTo はクエリ込みで Allowed Logout URLs への登録が必要
 */
function buildSyncFailedResponse(base: string): NextResponse {
  const errorUrl = new URL("/auth/error", base);
  errorUrl.searchParams.set("reason", USER_SYNC_FAILED);

  const logoutUrl = new URL(SDK_LOGOUT_PATH, base);
  logoutUrl.searchParams.set("returnTo", errorUrl.toString());
  return NextResponse.redirect(logoutUrl);
}

/** テストから直接呼べるよう、Auth0Client の設定から切り出している */
export const handleCallback: OnCallbackHook = async (error, ctx, session) => {
  const base = ctx.appBaseUrl ?? process.env.APP_BASE_URL!;

  if (error) {
    const url = new URL("/auth/error", base);
    // Action の deny は理由が description に入る
    const reason =
      error instanceof AuthorizationError ? error.cause.message : error.code;
    url.searchParams.set("reason", reason ?? "unknown");
    return NextResponse.redirect(url);
  }

  // app_user が無いと GET /me が 404 になるため、ログイン失敗として扱う
  if (!(await syncUser(session))) {
    return buildSyncFailedResponse(base);
  }

  return NextResponse.redirect(new URL(ctx.returnTo ?? HOME_PATH, base));
};

/** 期限切れ直前のトークンを送って API に 401 を返されないよう、早めに更新する */
const TOKEN_REFRESH_BUFFER_SECONDS = 60;

export const auth0 = new Auth0Client({
  routes: {
    login: SDK_LOGIN_PATH,
    logout: SDK_LOGOUT_PATH,
    callback: "/api/auth/callback",
    backChannelLogout: "/api/auth/backchannel-logout",
    profile: "/api/auth/profile",
  },
  // 既定で有効な access-token ルートはトークンを JSON で返し、ブラウザに渡してしまう
  enableAccessTokenEndpoint: false,
  tokenRefreshBuffer: TOKEN_REFRESH_BUFFER_SECONDS,

  authorizationParameters: {
    // アクセストークンを JWT にする
    audience: process.env.AUTH0_AUDIENCE,
    // IdP の選択を飛ばして Google へ直行する
    connection: "google-oauth2",
    // 既定値だが、offline_access を外すとリフレッシュトークンが発行されないため明示する
    scope: "openid profile email offline_access",
  },

  onCallback: handleCallback,
});

/**
 * SDK が post_logout_redirect_uri にそのまま渡すため絶対 URL にする
 * Allowed Logout URLs に完全一致で登録が必要
 */
export function buildLogoutReturnTo(): string {
  const base = process.env.APP_BASE_URL;
  if (!base) {
    throw new Error("APP_BASE_URL が未設定です");
  }
  return new URL(LOGIN_PATH, base).toString();
}
