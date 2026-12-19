import type { Metadata } from "next";

import { LoginScreen } from "@/domains/auth";

export const metadata: Metadata = { title: "로그인" };

export default function Page() {
  return <LoginScreen />;
}
