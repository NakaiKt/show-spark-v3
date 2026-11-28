import { AuthorizationError } from "@auth0/nextjs-auth0/errors";
import type { OnCallbackHook, SessionData } from "@auth0/nextjs-auth0/types";
import { NextResponse } from "next/server";
import { syncMe } from "@/lib/api/me";
import {
  AUTH_ERROR_PATH,
  getAppBaseUrl,
  HOME_PATH,
  SDK_LOGOUT_PATH,
  USER_SYNC_FAILED,
} from "@/lib/auth/routes";

// ログイン直後の処理
// SDK の設定（auth0.ts）とは分ける。こちらは app_user を作るアプリの処理のため

/** 失敗したら原因をログに残して false */
async function syncUser(session: SessionData | null): Promise<boolean> {
  const token = session?.tokenSet.accessToken;
  if (!token) {
    console.error("[auth] PUT /me: セッションにアクセストークンがありません");
    return false;
  }

  try {
    await syncMe(token);
    return true;
  } catch (error: unknown) {
    console.error("[auth] ユーザー情報を同期できませんでした", error);
    return false;
  }
}

/**
 * SDK は onCallback の戻り値にもセッション cookie を付ける
 * /auth/error へ直接飛ばすと app_user の無いセッションが残るため、ログアウトを経由する
 * returnTo はクエリ込みで Allowed Logout URLs への登録が必要
 */
function buildSyncFailedResponse(base: string): NextResponse {
  const errorUrl = new URL(AUTH_ERROR_PATH, base);
  errorUrl.searchParams.set("reason", USER_SYNC_FAILED);

  const logoutUrl = new URL(SDK_LOGOUT_PATH, base);
  logoutUrl.searchParams.set("returnTo", errorUrl.toString());
  return NextResponse.redirect(logoutUrl);
}

export const handleCallback: OnCallbackHook = async (error, ctx, session) => {
  const base = ctx.appBaseUrl ?? getAppBaseUrl();

  if (error) {
    const url = new URL(AUTH_ERROR_PATH, base);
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
