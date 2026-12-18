import type { ReactNode } from "react";

/** 로그인·가입 화면: 노치·홈 인디케이터 아래로 내용이 들어가지 않게 안전 영역을 비워요 (좌우는 body가 맡아요) */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-dvh pt-safe pb-safe">{children}</div>;
}
