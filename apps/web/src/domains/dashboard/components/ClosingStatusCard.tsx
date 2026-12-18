import { ChevronRight, Lock } from "lucide-react";
import Link from "next/link";

import type { Dashboard } from "@chagok/contracts";

import { BTN, LABEL, ROUTES, TEXT } from "@/shared/config";
import { cn } from "@/shared/lib";
import { Badge, Card } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";

const selectClosing = (d: Dashboard) => d.closing.status;

/** 카드 전체를 누를 수 있는 링크: 링크 글자의 `::after`가 카드를 덮어요 (포커스 링도 카드 전체) */
const STRETCHED_LINK =
  "flex items-center gap-0.5 text-label text-primary after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary";

/** S5 오늘 마감 상태. 상태는 배지의 문구(와 아이콘)로 전해요 */
export function ClosingStatusCard({ className }: { className?: string }) {
  const { data: status } = useDashboard(selectClosing);
  const isClosed = status === "closed";
  return (
    <Card
      as="section"
      className={cn(
        "duration-fast relative p-4 transition-colors hover:bg-surface-sunken md:p-5",
        className,
      )}
    >
      <h2 className="text-label text-text-sub">오늘 마감</h2>
      <div className="mt-2">
        {isClosed ? (
          <Badge tone="primary">
            <Lock className="size-3.5" aria-hidden="true" />
            {LABEL.closing.closed}
          </Badge>
        ) : (
          <Badge>{LABEL.closing[status]}</Badge>
        )}
      </div>
      {isClosed ? <p className="mt-2 text-caption text-text-sub">{TEXT.closedNotice}</p> : null}
      <Link href={ROUTES.closing} className={cn(STRETCHED_LINK, "mt-2 min-h-6")}>
        <span className={cn(isClosed && "sr-only")}>
          {isClosed ? TEXT.dayClosedLink : BTN.goClosing}
        </span>
        <ChevronRight className="size-4" aria-hidden="true" />
      </Link>
    </Card>
  );
}
