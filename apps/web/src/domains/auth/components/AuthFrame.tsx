import Link from "next/link";
import type { ReactNode } from "react";

import { Card, StackMark } from "@/shared/ui";

type AuthFrameProps = {
  title: string;
  description: string;
  children: ReactNode;
  /** 카드 아래 다른 화면으로 가는 링크 */
  footer: { question: string; label: string; href: string };
};

/**
 * 로그인·가입 공통 틀 (AUTH 2). 로고 가운데 → 카드(폭 최대 420) → 아래 링크.
 * 모바일은 위에서 48px 띄우고, 데스크탑(≥1024)은 화면 가운데에 둬요. 사이드바 없음.
 */
export function AuthFrame({ title, description, children, footer }: AuthFrameProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 pt-12 pb-10 lg:justify-center lg:py-10">
      <div className="flex w-full max-w-105 flex-col gap-6">
        <p className="flex items-center justify-center gap-2 text-title-3 text-text">
          <StackMark className="size-6 text-primary" />
          차곡
        </p>
        <Card as="section" aria-labelledby="auth-title" className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <h1 id="auth-title" className="text-title-1 text-text">
              {title}
            </h1>
            <p className="text-body text-text-sub">{description}</p>
          </div>
          {children}
        </Card>
        <p className="text-center text-body text-text-sub">
          {footer.question}{" "}
          <Link
            href={footer.href}
            replace
            className="rounded-control text-body-strong text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {footer.label}
          </Link>
        </p>
      </div>
    </main>
  );
}
