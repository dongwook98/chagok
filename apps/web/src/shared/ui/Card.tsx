import type { HTMLAttributes } from "react";

import { cn } from "../lib";

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "section" | "article";
};

/** 흰 카드. 테두리·그림자 없이 배경 대비로만 구분해요. */
export function Card({ as: Tag = "div", className, ...props }: CardProps) {
  return <Tag className={cn("rounded-card bg-surface p-5 md:p-6", className)} {...props} />;
}
