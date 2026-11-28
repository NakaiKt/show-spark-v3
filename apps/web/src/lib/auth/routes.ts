// 認証まわりのパス
// 何にも依存させない。表示部品やページが import しても Auth0Client を作らないようにするため

/** ログイン後の遷移先 */
export const HOME_PATH = "/apps";
/** 未ログイン時の遷移先 */
export const LOGIN_PATH = "/auth/login";
/** ログインに失敗したときの遷移先。理由は reason クエリで渡す */
export const AUTH_ERROR_PATH = "/auth/error";

export const SDK_LOGIN_PATH = "/api/auth/login";
export const SDK_LOGOUT_PATH = "/api/auth/logout";

/** PUT /me 失敗時の /auth/error の reason */
export const USER_SYNC_FAILED = "user_sync_failed";

/** 未設定のまま組み立てると壊れたリダイレクトになるため、ここで失敗させる */
export function getAppBaseUrl(): string {
  const base = process.env.APP_BASE_URL;
  if (!base) {
    throw new Error("APP_BASE_URL が未設定です");
  }
  return base;
}

/**
 * SDK が post_logout_redirect_uri にそのまま渡すため絶対 URL にする
 * Allowed Logout URLs に完全一致で登録が必要
 */
export function buildLogoutReturnTo(): string {
  return new URL(LOGIN_PATH, getAppBaseUrl()).toString();
}
