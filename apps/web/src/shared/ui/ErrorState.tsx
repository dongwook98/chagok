import { cn } from "../lib";
import { Button } from "./Button";
import { StackMark } from "./StackMark";

type ErrorStateProps = {
  title: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
};

/** 불러오기에 실패했을 때. EmptyState와 같은 구조에 `role="alert"`와 다시 시도 버튼을 둬요. */
export function ErrorState({
  title,
  description = "잠시 뒤에 다시 시도해 주세요",
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center", className)}
    >
      <StackMark className="mb-2 size-12 text-text-disabled" />
      <p className="text-title-3 text-text">{title}</p>
      <p className="text-body text-text-sub">{description}</p>
      {onRetry ? (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            다시 시도
          </Button>
        </div>
      ) : null}
    </div>
  );
}
