import { CircleAlert } from "lucide-react";

/** 폼 상단 오류 알림 (`danger-tint`, `role="alert"`라 나타나면 바로 읽혀요) */
export function FormAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-control bg-danger-tint px-4 py-3 text-label text-danger"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
