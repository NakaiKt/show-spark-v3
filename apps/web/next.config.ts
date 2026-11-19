import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Google アカウントのプロフィール画像（Auth0 の picture クレーム）
    remotePatterns: [new URL("https://lh3.googleusercontent.com/**")],
  },
};

export default nextConfig;
