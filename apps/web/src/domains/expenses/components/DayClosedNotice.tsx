import { Lock } from "lucide-react";
import Link from "next/link";

import { ERR, ROUTES, TEXT } from "@/shared/config";
import { cn } from "@/shared/lib";

/** 마감한 날 안내 (`warning-tint`, `role="alert"`, QUICK-ENTRY 5·DOMAIN 5). 저장 버튼이 `aria-describedby`로 이 id를 가리켜요 */
export function DayClosedNotice({ id, className }: { id?: string; className?: string }) {
  return (
    <div
      id={id}
      role="alert"
      className={cn(
        "flex items-start gap-2 rounded-control bg-warning-tint p-3 text-label text-text",
        className,
      )}
    >
      <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
      <p>
        {ERR.DAY_CLOSED}{" "}
        <Link
          href={ROUTES.closing}
          className="rounded-control text-primary underline underline-offset-2"
        >
          {TEXT.dayClosedLink}
        </Link>
      </p>
    </div>
  );
}
