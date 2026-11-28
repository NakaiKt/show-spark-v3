// catchError のフォールバックは Client Component である必要がある
// 寸法を共有するため、本体とスケルトンも同じファイルに置く
"use client";

import { catchError, type ErrorInfo } from "next/error";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Me } from "@/lib/api/me";
import { cn } from "@/lib/utils";

// 本体・スケルトン・エラー表示で共有する寸法
// ずれると表示の切り替え時にガタつく
const AVATAR_SIZE = 64;
const CONTAINER_CLASS = "flex flex-col items-center gap-2";
const NAME_CLASS = "text-lg font-semibold";
const EMAIL_CLASS = "text-sm text-muted-foreground";
/** 本体と同じ文字サイズのクラスと併用し、1 行分の高さにする */
const TEXT_LINE_SKELETON_CLASS = "h-[1lh]";

interface MeProfileProps {
  me: Me;
}

/** データは props でのみ受け取る */
export const MeProfile = ({ me }: MeProfileProps) => (
  <div className={CONTAINER_CLASS}>
    {me.picture && (
      <Image
        src={me.picture}
        alt=""
        width={AVATAR_SIZE}
        height={AVATAR_SIZE}
        className="rounded-full"
      />
    )}
    <p className={NAME_CLASS}>{me.name ?? "（名前未設定）"}</p>
    <p className={EMAIL_CLASS}>{me.email}</p>
  </div>
);

export const MeProfileSkeleton = () => (
  // <output> は role="status" を持つため、読み込み中が支援技術に伝わる
  <output className={CONTAINER_CLASS} aria-label="ユーザー情報を読み込み中">
    <Skeleton
      className="rounded-full"
      style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
    />
    <Skeleton className={cn(NAME_CLASS, TEXT_LINE_SKELETON_CLASS, "w-32")} />
    <Skeleton className={cn(EMAIL_CLASS, TEXT_LINE_SKELETON_CLASS, "w-48")} />
  </output>
);

/** retry() はサーバー側で取得し直し、成功すれば本体に置き換わる */
function MeProfileErrorFallback(_props: object, { retry }: ErrorInfo) {
  return (
    <div className={CONTAINER_CLASS} role="alert">
      <p className={EMAIL_CLASS}>ユーザー情報を取得できませんでした</p>
      <Button variant="outline" size="sm" onClick={() => retry()}>
        再試行
      </Button>
    </div>
  );
}

export const MeProfileErrorBoundary = catchError(MeProfileErrorFallback);
