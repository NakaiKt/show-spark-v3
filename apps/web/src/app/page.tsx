import { redirect } from "next/navigation";
import { HOME_PATH } from "@/lib/auth/routes";

// トップに固有の画面は無い。未ログインなら proxy がログイン画面へ送る
export default function Home() {
  redirect(HOME_PATH);
}
