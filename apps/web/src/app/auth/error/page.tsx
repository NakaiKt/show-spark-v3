import { LOGIN_PATH, USER_SYNC_FAILED } from "@/lib/auth/routes";

const MESSAGES: Record<string, string> = {
  // onCallback の PUT /me が失敗
  [USER_SYNC_FAILED]:
    "ユーザー情報を登録できませんでした。時間をおいて、もう一度お試しください。",
  // Post-Login Action の api.access.deny('registration_closed')
  registration_closed:
    "現在このアカウントは登録を受け付けていません。管理者に連絡してください。",
};

const DEFAULT_MESSAGE = "時間をおいて、もう一度お試しください。";

type Props = { searchParams: Promise<{ reason?: string }> };

export default async function AuthErrorPage({ searchParams }: Props) {
  const { reason } = await searchParams;
  // 継承したプロパティ（__proto__ など）を引かないよう、自分のキーだけを見る
  const message =
    reason && Object.hasOwn(MESSAGES, reason)
      ? MESSAGES[reason]
      : DEFAULT_MESSAGE;

  return (
    <main>
      <h1>ログインできませんでした</h1>
      <p>{message}</p>
      <a href={LOGIN_PATH}>ログイン画面に戻る</a>
    </main>
  );
}
