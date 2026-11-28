# レビュー依頼：Phase 4 フロント — API からデータを取得する基盤

## 対象の Issue

- **#8 Phase 4 — フロント（ローカル一気通貫）**
- 親: #13 Epic: 土台構築（walking skeleton） / 前: #7 / 次: #9 Phase 5 — AWS デプロイ
- Issue のゴール: ローカルの3プロセス（web / api / db）で、Google ログイン → 自分の情報表示まで一気通貫で動かす

## このレビューの範囲

- 差分: `git diff 0037cac` と、まだ git に追加していないファイル
  - コミット済み: `8fe8dbb`〜`284bdd1`（7件）
  - 未コミット: 作業ツリーの変更すべて（ファイルの移動を含む。移動は `git mv` で行っている）
- 対象は **Web 側（`apps/web/`）** と `AGENT.md`・README
- API 側（`/me` の実装、`HTTPBearer`、OpenAPI の書き出し、型生成）は `0037cac` までにコミット済みで、範囲外。今回の差分で `apps/api/` に入っているのはコメントとドキュメントだけ

## Issue の作業内容ごとの状況

| 作業内容 | 状況 | 場所 |
|---|---|---|
| Next.js + `@auth0/nextjs-auth0` | 済（v4 で確定） | `apps/web/package.json` |
| ログイン / ログアウト導線 | 済 | `app/auth/login/page.tsx`・`components/logout-button.tsx` |
| 保護されたページで `/me` の結果を表示 | 済 | `app/apps/page.tsx` → `components/me/` |
| `lib/api-client` — トークンを Authorization ヘッダに載せる薄いラッパ。生成した型を使う | 済。**範囲を広げた**（下記「今回やったこと」の 1） | `lib/api-client/` |
| API: `PUT /me` / `GET /me` に分ける | 済（`0037cac` まで） | `apps/api/src/app/routers/me.py` |
| `onCallback` でログイン時に `PUT /me` を1回呼び、失敗したら `/auth/error` へ | 済。ログアウトを経由して戻す | `lib/auth/callback.ts` |
| Auth0: post-login Action で名前空間付きのカスタムクレームを追加 | Auth0 の管理画面での設定。API 側は `https://show-spark/` の名前空間で読む | `apps/api/src/app/auth.py` |
| Auth0: API（Audience）を登録し `AUTH0_AUDIENCE` に設定 | Auth0 の管理画面での設定。Web は `authorizationParameters.audience` で渡す | `lib/auth/auth0.ts` |
| API: `response_model` と 401 / 404 / 409 の `responses` | 済（`0037cac` まで） | `routers/me.py` |
| API: `HTTPBearer(auto_error=False)` | 済（`0037cac` まで） | `auth.py` |
| 型生成の npm スクリプト | 済（`npm run gen:api-types`） | ルートの `package.json`・`packages/api-types/` |
| `npm run local` と VS Code タスク `local` | 済 | ルートの `package.json`・`.vscode/tasks.json` |
| 注意: v4 のコールバックのパスを確定し、Allowed Callback URLs と README を合わせる | 済。SDK のルートを `/api/auth/*` に設定し、README に記載 | `lib/auth/auth0.ts`・`apps/web/README.md` |

## 受け入れ条件の状況

| 受け入れ条件 | 状況 |
|---|---|
| 3プロセスで、ログイン → Google → 自分の情報が画面に出る | **未確認。** コード上の経路はつながっている。ブラウザでの通し確認はまだしていない |
| 表示される情報が `/me` 経由（DB を通ったもの）であること | コード上は満たす。表示は `MeSection` → `getMe()` → `GET /me` だけで、ID トークンを読んでいない。実機では未確認 |
| `/docs` で 401 / 404 / 409 が表示され、Authorize ボタンから実行できる | API 側で実装済み（`0037cac` まで）。今回は再確認していない |
| ログイン時だけ `last_login_at` が更新され、`/apps` の再読み込みでは変わらない | コード上は満たす。`PUT /me` を呼ぶのは `onCallback` だけで、`/apps` は `GET /me`（読み取りのみ）だけを呼ぶ。`PUT /me` の更新内容は API の統合テストで確認済み。実機では未確認 |
| 型生成コマンド1つで型が更新され、`lib/api-client` が手書きの型を持たない | 満たす。`lib/api-client/index.ts` と `lib/api/me.ts` は生成した型（`@api-types/schema`）だけを使う |

→ **Issue を閉じる前に、ブラウザでの通し確認（受け入れ条件の 1・2・4）が残っている。**

## 今回やったこと

Issue の「1つ以上の API を通す」に加えて、今後のシーズン・アニメ・かんばん画面がそのまま真似できる**データ取得の見本**を作ることを目的にした。

### 1. フロントから API を通してデータを取得する基盤

- 取得する側と表示する側を分けた
  - `components/me/me-section.tsx` — 取得・読み込み中・未登録・失敗をここで扱う。ページは置くだけ
  - `components/me/me-profile.tsx` — props だけで描画。スケルトンと寸法の定数を同じファイルに置く
- API の呼び出しは `lib/api/<リソース>.ts` に集め、ページ・コンポーネントから `createApiClient` を直接呼ばない
- アクセストークンはブラウザに渡さない（`server-only`）

### 2. 2つのレビュー（Claude / Codex）で見つかった5件の修正

| 指摘 | 重大度 | 修正 |
|---|---|---|
| SDK の access-token ルートがアクセストークンを JSON でブラウザに返す | HIGH | `enableAccessTokenEndpoint: false` |
| Server Component で更新したトークンが cookie に保存されず、古いリフレッシュトークンを使い回す | HIGH | `proxy.ts` で `getAccessToken(request, response)` を呼んで保存する |
| トークンの更新に失敗すると `/apps` と `/auth/login` の間でリダイレクトが止まらない | HIGH | 更新に失敗したら SDK のログイン（`/api/auth/login`）へ直接送る |
| 401 も 5xx も同じ例外で、直らないエラーにも再試行ボタンが出る | MEDIUM | `ApiError` を3種類（`unauthorized` / `rejected` / `unavailable`）に分け、`<ApiFailure>` で表示を分ける |
| API 呼び出しにタイムアウトが無い | MEDIUM | リクエストごとに `AbortSignal.timeout(10_000)` |

あわせて `tokenRefreshBuffer: 60` を設定し、期限切れ直前のトークンで 401 になるのを防いだ。

### 3. Web 側のテストの仕組みと見本（Vitest）

- `npm test`（`apps/web`）/ `npm run test:web`（ルート）。カバレッジは 70% を下回ると失敗する
- 見本: `lib/api/me.test.ts`（リソース）・`lib/api-client/*.test.ts`（共通処理）・`lib/auth/callback.test.ts`（モジュールの差し替え）・`proxy.test.ts`（画面遷移）・`components/api-failure.test.tsx`（コンポーネント）
- 実装をわざと壊し、テストが落ちることを確かめた（401 の分類、ループの回帰、2xx 以外の変換）

### 4. 全 API に共通する処理を1か所に集めた

- トークン・タイムアウト・失敗の `ApiError` への変換は、openapi-fetch のミドルウェアとして `lib/api-client/index.ts` に置いた。リソースのファイルに書き忘れる余地が無い
- `lib/api/me.ts` に残ったのは、呼ぶエンドポイントと「404 なら `null`」だけ
- テストも同じ分け方にした。共通処理は `lib/api-client/` のテストで一度だけ確かめ、`me.test.ts` は me 固有の5件だけ

### 5. 関心ごととカプセル化の整理

- `lib/auth0.ts` を3つに分けた
  - `lib/auth/routes.ts` — パスの定数。何にも依存しない。ページ・表示部品はここだけを import する
  - `lib/auth/callback.ts` — ログイン直後に app_user を作るアプリの処理
  - `lib/auth/auth0.ts` — SDK の設定だけ
- `lib/api-client/` をフォルダにし、外に見せるものと内部のものを分けた
  - `index.ts`（`createApiClient`・`unwrap`）— `lib/api/` からだけ
  - `errors.ts`（`ApiError`・`isApiError`）— どこからでも
  - `convert.ts` — 内部実装
  - 境界は Biome の `noRestrictedImports` で強制している
- 循環 import は1本だけ残している（`auth0` → `callback` → `me` → `api-client` → `auth0`）。ログイン直後の処理が API を呼び、API がセッションを使うため避けられない。理由は `lib/api-client/index.ts` と `AGENT.md` に書いた

設計のルールは `AGENT.md` の「フロントの層と責務」にまとめた。

## 特に見てほしい点

1. **認証の経路にループや中途半端なセッションが残る道が無いか。** `proxy.ts` のトークン更新と、失敗時の SDK ログインへの送り先。`lib/auth/callback.ts` の同期失敗時のログアウト経由
2. **見本として横に展開して破綻しないか。** `seasons.ts` / `season-section.tsx` を足すときに、書くのは「エンドポイント・意味のある戻り値・表示」だけで済む形になっているか
3. **`lib/api-client/` と `lib/auth/` の分け方と公開範囲。** 循環 import を1本残す判断
4. **`ApiError` の3分類と `<ApiFailure>` の表示。** 本番ではエラー境界にエラーの種類が渡らないため、分岐をサーバー側で行っている

## 確認済み

| 確認 | 結果 |
|---|---|
| Web の型チェック（`tsc --noEmit`） | 成功 |
| Web のテスト（Vitest） | 49 件すべて成功。カバレッジ 96% |
| API のユニットテスト（`pytest tests/unit`） | 25 件すべて成功 |
| Biome の import 境界 | 違反する import を書いたファイルで lint を実行し、エラーになることを確認 |
| SDK・Next.js の挙動 | `node_modules` のソースとドキュメントで確認（トークン取得ルートの既定値、Server Component でトークンを保存できないこと、proxy で書いた cookie が同じリクエストの Server Component から読めること、openapi-fetch のミドルウェアの例外の扱い） |

## 未確認

- ブラウザでの通し確認（受け入れ条件の 1・2・4）
- トークンを失効させたときに、SDK のログインを通って新しいセッションに置き換わること
- `next build`
- Auth0 のテナント設定（Refresh Token Rotation、Allow Offline Access、Allowed Logout URLs）
- API の統合テスト（DB が必要なため今回は未実行）

## 既知の残課題（今回は直していない）

| 内容 | 影響 |
|---|---|
| `PUT /me` の 409（メールの重複）でも、ログイン失敗画面に「時間をおいて再試行」と出る | 再試行しても直らないのに再試行を勧める |
| `/auth/error?reason=__proto__` で 500 になる | `Object.hasOwn` で判定すれば直る |
| `Me` の全フィールド（`sub` など）が Client Component の props としてブラウザに送られる | 表示に使うフィールドだけを渡せば直る |
| `*-section.tsx` ごとに try/catch → `<ApiFailure>` を書く | 書き忘れると、ログインし直すべきエラーにも再試行ボタンが出る。section が3つ以上になったら共通化を検討 |
| `unwrap()` は本文の無い応答（204）に使えない | 該当する API が今は無い。DELETE などを足すときに対応 |
| 一部ファイルの改行コードが CRLF で、Biome のフォーマットエラーが出る | 今回の変更より前から。別途まとめて直す |
| E2E（Playwright）が無い | `async` の Server Component（`*-section.tsx`）は Vitest で描画できないため、E2E で確かめる必要がある |

## 範囲外

- `openapi.json` の再生成差分を CI で検出する仕組み（Issue #8 で範囲外と明記。CI を整備するフェーズで扱う）
