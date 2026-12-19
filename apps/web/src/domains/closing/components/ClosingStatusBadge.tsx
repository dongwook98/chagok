import { Lock } from "lucide-react";
import type { Ref } from "react";

import type { ClosingStatus } from "@chagok/contracts";

import { LABEL } from "@/shared/config";
import { Badge } from "@/shared/ui";

type ClosingStatusBadgeProps = {
  status: ClosingStatus;
  /** 마감한 뒤 포커스를 옮기는 자리 (CLOSING 6). 그래서 `tabIndex={-1}`이에요 */
  ref?: Ref<HTMLSpanElement>;
};

/** 마감 상태 배지: 마감 전(neutral) · 마감했어요(primary + 자물쇠) · 다시 열었어요(neutral). 문구로도 상태를 알려요 */
export function ClosingStatusBadge({ status, ref }: ClosingStatusBadgeProps) {
  return (
    <Badge
      ref={ref}
      tabIndex={-1}
      tone={status === "closed" ? "primary" : "neutral"}
      className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {status === "closed" ? <Lock className="size-3.5" aria-hidden="true" /> : null}
      {LABEL.closing[status]}
    </Badge>
  );
}
