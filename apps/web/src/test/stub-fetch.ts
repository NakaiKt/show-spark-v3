import { vi } from "vitest";

// API を呼ぶテストで共通に使う、fetch の差し替え

/** 1回分の応答を返す fetch を差し込み、呼び出しを記録する */
export function stubFetch(response: Response | Error) {
  const fetchMock = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) {
      throw response;
    }
    return response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** 1回目の呼び出しで送られた Request を取り出す */
export function sentRequest(fetchMock: ReturnType<typeof stubFetch>): Request {
  const [input] = fetchMock.mock.calls[0] ?? [];
  if (!(input instanceof Request)) {
    throw new Error("fetch が Request で呼ばれていません");
  }
  return input;
}
