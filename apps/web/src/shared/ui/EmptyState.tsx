import type { ReactNode } from "react";

import { cn } from "../lib";
import { StackMark } from "./StackMark";

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center", className)}>
      <StackMark className="mb-2 size-12 text-text-disabled" />
      <p className="text-title-3 text-text">{title}</p>
      {description ? <p className="text-body text-text-sub">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
