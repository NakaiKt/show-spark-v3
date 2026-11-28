import { Button } from "@/components/ui/button";
import { buildLogoutReturnTo, SDK_LOGOUT_PATH } from "@/lib/auth/routes";

/**
 * ログアウトは cookie と Auth0 の SSO セッションを消す
 * リンク（GET）だとプリフェッチやクローラで発火しうるため、フォーム送信にする
 * Base UI の Button は既定が type="button" なので submit を明示する
 */
const LogoutButton = () => (
  <form action={SDK_LOGOUT_PATH} method="get">
    <input type="hidden" name="returnTo" value={buildLogoutReturnTo()} />
    <Button type="submit" variant="outline">
      ログアウト
    </Button>
  </form>
);

export default LogoutButton;
