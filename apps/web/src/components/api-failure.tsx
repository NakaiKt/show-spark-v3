import { ApiError } from "@/lib/api-client/errors";
import { SDK_LOGIN_PATH } from "@/lib/auth/routes";

interface ApiFailureProps {
  error: unknown;
  /** 何の取得に失敗したか（例: ユーザー情報） */
  subject: string;
}

/**
 * *-section.tsx の取得失敗をここに渡す
 * 再試行で直るものは外側のエラー境界へ投げ、直らないものはその場で案内する
 * 本番では境界にエラーの種類が渡らないため、サーバー側で分ける
 */
export function ApiFailure({ error, subject }: ApiFailureProps) {
  if (!(error instanceof ApiError) || error.kind === "unavailable") {
    throw error;
  }

  if (error.kind === "unauthorized") {
    return (
      <div role="alert">
        <p>ログインの有効期限が切れました</p>
        {/* SDK のルートはクライアント遷移できないため <a> にする */}
        <a href={SDK_LOGIN_PATH}>ログインし直す</a>
      </div>
    );
  }

  return <p role="alert">{subject}を取得できませんでした</p>;
}
