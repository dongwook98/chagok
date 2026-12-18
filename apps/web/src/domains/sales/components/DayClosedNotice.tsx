import { Lock } from "lucide-react";
import Link from "next/link";
import type { MouseEvent } from "react";

import { ERR, ROUTES, TEXT } from "@/shared/config";

type DayClosedNoticeProps = {
  id?: string;
  /** "마감 화면으로"를 눌렀을 때 (시트 닫기 요청) */
  onNavigate?: (event: MouseEvent<HTMLAnchorElement>) => void;
};

/** 마감한 날 안내 (`warning-tint`, `role="alert"`). 마감 조회로 알았을 때와 서버 `DAY_CLOSED` 때 같아요 (DOMAIN 5) */
export function DayClosedNotice({ id, onNavigate }: DayClosedNoticeProps) {
  return (
    <div
      id={id}
      role="alert"
      className="flex items-start gap-2 rounded-control bg-warning-tint px-4 py-3 text-label text-text"
    >
      <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        {ERR.DAY_CLOSED}{" "}
        <Link
          href={ROUTES.closing}
          onClick={onNavigate}
          className="text-primary underline underline-offset-2"
        >
          {TEXT.dayClosedLink}
        </Link>
      </p>
    </div>
  );
}
