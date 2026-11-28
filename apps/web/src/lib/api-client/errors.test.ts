import { describe, expect, it } from "vitest";
import { ApiError, isApiError } from "@/lib/api-client/errors";

describe("isApiError", () => {
  it("ステータスが一致する ApiError だけを true にする", () => {
    const notFound = new ApiError("rejected", "GET /x", { status: 404 });

    expect(isApiError(notFound, 404)).toBe(true);
    expect(isApiError(notFound, 409)).toBe(false);
    expect(isApiError(new Error("404"), 404)).toBe(false);
  });
});
