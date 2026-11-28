import "server-only";

import type { components } from "@api-types/schema";
import { createApiClient, unwrap } from "@/lib/api-client";
import { isApiError } from "@/lib/api-client/errors";

/** DB に保存されているユーザー情報 */
export type Me = components["schemas"]["MeGetResponse"];
export type SyncedMe = components["schemas"]["MeUpdateResponse"];

const NOT_FOUND = 404;

/**
 * app_user に行が無ければ null
 * それ以外の失敗は ApiError
 */
export async function getMe(): Promise<Me | null> {
  try {
    return await unwrap(createApiClient().GET("/me"));
  } catch (error: unknown) {
    if (isApiError(error, NOT_FOUND)) {
      return null;
    }
    throw error;
  }
}

/**
 * クレームの内容で app_user を作成・更新する
 * onCallback 専用
 * セッションがまだ cookie に無いため、トークンを引数で受け取る
 */
export const syncMe = (accessToken: string): Promise<SyncedMe> =>
  unwrap(createApiClient({ accessToken }).PUT("/me"));
