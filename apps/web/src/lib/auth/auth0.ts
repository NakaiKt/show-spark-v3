import { Auth0Client } from "@auth0/nextjs-auth0/server";
import { handleCallback } from "@/lib/auth/callback";
import { SDK_LOGIN_PATH, SDK_LOGOUT_PATH } from "@/lib/auth/routes";

// Auth0 SDK の設定だけを置く
// import すると Auth0Client が作られ環境変数を読むため、パスだけ使いたいときは routes.ts を使う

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
