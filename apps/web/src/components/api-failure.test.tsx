// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ApiFailure } from "@/components/api-failure";
import { ApiError } from "@/lib/api-client/errors";

// コンポーネントのテストの見本
// async の Server Component は Vitest で描画できないため、表示の分岐は同期のコンポーネントに切り出して確かめる

afterEach(cleanup);

describe("ApiFailure", () => {
  it("unauthorized なら、SDK のログインへのリンクを出す", () => {
    render(
      <ApiFailure
        error={new ApiError("unauthorized", "GET /me: expired")}
        subject="ユーザー情報"
      />,
    );

    const link = screen.getByRole("link", { name: "ログインし直す" });
    expect(link.getAttribute("href")).toBe("/api/auth/login");
  });

  it("rejected なら、再試行ボタンを出さずに失敗を伝える", () => {
    render(
      <ApiFailure
        error={new ApiError("rejected", "GET /me: 403", { status: 403 })}
        subject="ユーザー情報"
      />,
    );

    expect(screen.getByRole("alert").textContent).toBe(
      "ユーザー情報を取得できませんでした",
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    {
      name: "unavailable",
      error: new ApiError("unavailable", "GET /me: 500", { status: 500 }),
    },
    { name: "ApiError 以外", error: new Error("bug") },
  ])("$name なら、再試行できるようエラー境界へ投げる", ({ error }) => {
    expect(() => ApiFailure({ error, subject: "ユーザー情報" })).toThrow(error);
  });
});
