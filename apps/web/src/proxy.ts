import { AccessTokenError } from "@auth0/nextjs-auth0/errors";
import { type NextRequest, NextResponse } from "next/server";
import { auth0, HOME_PATH, LOGIN_PATH, SDK_LOGIN_PATH } from "@/lib/auth0";

/** ログイン必須 */
const PROTECTED_PREFIX = "/apps";
/**
 * ログイン画面など
 * ログイン済みならホームへ戻す
 */
const AUTH_UI_PREFIX = "/auth";
/** SDK のルート（判定の対象外） */
const SDK_AUTH_PREFIX = "/api/auth";

const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/**
 * auth0.middleware() の Set-Cookie を引き継いでリダイレクトする
 * 引き継がないとセッションのローリング更新が失われる
 */
function redirectKeepingCookies(to: URL, from: NextResponse): NextResponse {
  const res = NextResponse.redirect(to);
  for (const cookie of from.cookies.getAll()) {
    res.cookies.set(cookie);
  }
  return res;
}

export async function proxy(request: NextRequest) {
  const authResponse = await auth0.middleware(request);
  const { pathname, search } = request.nextUrl;

  // 手を加えると認証フローが壊れる
  if (isUnder(pathname, SDK_AUTH_PREFIX)) {
    return authResponse;
  }

  const isProtected = isUnder(pathname, PROTECTED_PREFIX);
  const isAuthUi = isUnder(pathname, AUTH_UI_PREFIX);

  // 公開ページはセッションを読まずに通す
  if (!isProtected && !isAuthUi) {
    return authResponse;
  }

  const session = await auth0.getSession(request);

  if (isProtected && !session) {
    const to = new URL(LOGIN_PATH, request.nextUrl.origin);
    to.searchParams.set("returnTo", `${pathname}${search}`);
    return redirectKeepingCookies(to, authResponse);
  }

  if (isProtected) {
    // Server Component では更新したトークンを cookie に保存できないため、ここで更新する
    // 保存しないと古いリフレッシュトークンを使い回し、Rotation で失効する
    try {
      await auth0.getAccessToken(request, authResponse);
    } catch (error: unknown) {
      if (!(error instanceof AccessTokenError)) {
        throw error;
      }
      // SDK はセッションを消さないため、/auth/login へ送るとホームへ戻されてループする
      // SDK のログインを直接通し、新しいセッションで置き換える
      const to = new URL(SDK_LOGIN_PATH, request.nextUrl.origin);
      to.searchParams.set("returnTo", `${pathname}${search}`);
      return redirectKeepingCookies(to, authResponse);
    }
  }

  if (isAuthUi && session) {
    return redirectKeepingCookies(
      new URL(HOME_PATH, request.nextUrl.origin),
      authResponse,
    );
  }

  return authResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};
