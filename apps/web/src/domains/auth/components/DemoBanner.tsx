"use client";

import { useQuery } from "@tanstack/react-query";

import { AUTH, ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";

import { authQueries } from "../api/auth.queries";
import { useLogout } from "../api/use-logout";

/**
 * 둘러보기(`me.isDemo`) 중에만 보이는 얇은 안내 띠 (APP-SHELL). 저장은 서버가 막아요.
 * "가입하기"는 로그아웃한 뒤 가입 화면으로 가요 (로그인 상태에서는 proxy가 `/signup`을 대시보드로 돌려보내서요).
 * 조회가 끝나기 전·실패했을 때는 아무것도 그리지 않아요.
 */
export function DemoBanner() {
  const me = useQuery(authQueries.me());
  const logout = useLogout({ redirectTo: ROUTES.signup });
  if (!me.data?.isDemo) return null;
  return (
    <div data-demo-banner className="bg-primary-tint pt-safe">
      <div className="mx-auto flex max-w-300 items-center justify-between gap-3 px-4 py-2 md:px-8">
        <p className="text-label text-text">{AUTH.demoBanner.text}</p>
        <Button
          size="sm"
          variant="ghost"
          loading={logout.isPending}
          className="-my-1 shrink-0 text-primary"
          onClick={() => logout.mutate()}
        >
          {AUTH.demoBanner.signup}
        </Button>
      </div>
    </div>
  );
}
