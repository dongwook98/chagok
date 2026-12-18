import { cn } from "../lib";
import { StackMark } from "./StackMark";

type LoadingStateProps = {
  label?: string;
  className?: string;
};

export function LoadingState({ label = "불러오고 있어요", className }: LoadingStateProps) {
  return (
    <div
      role="status"
      className={cn("flex flex-col items-center gap-3 px-6 py-10 text-center", className)}
    >
      <StackMark animated className="text-primary size-12" />
      <p className="text-label text-text-sub">{label}</p>
    </div>
  );
}
