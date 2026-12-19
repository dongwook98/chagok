import type { Metadata } from "next";

import { SignupScreen } from "@/domains/auth";

export const metadata: Metadata = { title: "가입하기" };

export default function Page() {
  return <SignupScreen />;
}
