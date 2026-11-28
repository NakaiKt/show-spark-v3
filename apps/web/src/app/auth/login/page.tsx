import { HOME_PATH, SDK_LOGIN_PATH } from "@/lib/auth/routes";

type Props = { searchParams: Promise<{ returnTo?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { returnTo } = await searchParams;

  // returnTo は SDK が toSafeRedirect で検証する
  // そのまま渡してもオープンリダイレクトにならない
  const href = `${SDK_LOGIN_PATH}?returnTo=${encodeURIComponent(returnTo ?? HOME_PATH)}`;

  return (
    <main>
      <h1>show-spark</h1>
      <p>Google アカウントでログインしてください。</p>
      <a href={href}>Google でログイン</a>
    </main>
  );
}
