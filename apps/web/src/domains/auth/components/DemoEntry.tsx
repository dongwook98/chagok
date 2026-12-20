"use client";

import { Eye } from "lucide-react";
import { useRouter } from "next/navigation";

import { AUTH, ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";

import { useDemoLogin } from "../api/use-demo-login";
import { demoErrorMessage } from "../model/auth-error";
import { FormAlert } from "./FormAlert";

/** 로그인 카드 아래 "가입 없이 둘러보기" (AUTH 2). 시드 데이터가 든 읽기 전용 매장으로 들어가요 */
export function DemoEntry() {
  const router = useRouter();
  const demo = useDemoLogin();
  // 성공 뒤 화면이 바뀔 때까지도 로딩으로 둬요 (중복 제출 방지)
  const busy = demo.isPending || demo.isSuccess;
  return (
    <div className="flex flex-col gap-3">
      {demo.isError ? <FormAlert message={demoErrorMessage(demo.error)} /> : null}
      <Button
        variant="secondary"
        size="lg"
        loading={busy}
        className="w-full"
        onClick={() =>
          demo.mutate(undefined, { onSuccess: () => router.replace(ROUTES.dashboard) })
        }
      >
        {busy ? null : <Eye className="size-5" aria-hidden="true" />}
        {AUTH.login.demo}
      </Button>
      <p className="text-center text-label text-text-sub">{AUTH.login.demoHint}</p>
    </div>
  );
}
