import { Suspense } from "react";
import { ApiFailure } from "@/components/api-failure";
import {
  MeProfile,
  MeProfileErrorBoundary,
  MeProfileSkeleton,
} from "@/components/me/me-profile";
import { getMe, type Me } from "@/lib/api/me";

/** 取得中は外側の Suspense がスケルトンを出す */
async function MeSectionContent() {
  let me: Me | null;
  try {
    me = await getMe();
  } catch (error: unknown) {
    return <ApiFailure error={error} subject="ユーザー情報" />;
  }

  if (!me) {
    return <p>ユーザー情報がまだ登録されていません。</p>;
  }
  return <MeProfile me={me} />;
}

/**
 * 取得・読み込み中・未登録・取得失敗をこの中で扱う
 * 呼び出し側は置くだけでいい
 */
export const MeSection = () => (
  <MeProfileErrorBoundary>
    <Suspense fallback={<MeProfileSkeleton />}>
      <MeSectionContent />
    </Suspense>
  </MeProfileErrorBoundary>
);
