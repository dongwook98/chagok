"use client";

import { Check, CircleAlert } from "lucide-react";
import { useSyncExternalStore } from "react";

import { cn } from "../lib";

type ToastTone = "success" | "error";
type ToastItem = { id: string; tone: ToastTone; message: string };

/** 토스트가 사라지기까지 (UX-WRITING 8: 4초) */
export const TOAST_DURATION_MS = 4000;

let items: readonly ToastItem[] = [];
let seq = 0;
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function emit() {
  for (const listener of listeners) listener();
}

function dismiss(id: string) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  items = items.filter((item) => item.id !== id);
  emit();
}

function show(tone: ToastTone, message: string, id: string | undefined) {
  seq += 1;
  const key = id ?? `toast-${seq}`;
  clearTimeout(timers.get(key));
  // 같은 id는 교체해요 (연속 탭의 재고 토스트처럼 마지막 것만 남겨요)
  items = [...items.filter((item) => item.id !== key), { id: key, tone, message }];
  timers.set(
    key,
    setTimeout(() => dismiss(key), TOAST_DURATION_MS),
  );
  emit();
}

/**
 * 전역 토스트 호출 API. 어디서든 부르고, 화면에는 `app/providers.tsx`에 한 번 놓은 `<Toaster />`가 그려요.
 * 문구는 `shared/config/copy.ts`의 `TOAST.*`(성공)·`ERR.*`(오류)를 써요.
 * - `success`: `role="status"`, `error`: `role="alert"`
 * - `options.id`가 같으면 이전 토스트를 교체해요
 */
export const toast = {
  success: (message: string, options?: { id?: string }) => show("success", message, options?.id),
  error: (message: string, options?: { id?: string }) => show("error", message, options?.id),
  dismiss,
  /** 모든 토스트를 지워요 (테스트용) */
  clear: () => {
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    items = [];
    emit();
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const getSnapshot = () => items;
const EMPTY_ITEMS: readonly ToastItem[] = [];
const getServerSnapshot = (): readonly ToastItem[] => EMPTY_ITEMS;

const TONES: Record<ToastTone, string> = {
  success: "bg-text text-surface",
  error: "bg-danger text-surface",
};

/**
 * 토스트가 쌓이는 자리. 앱에 한 번만 놓아요 (`providers.tsx`).
 * 알림 영역(`role="status"`·`role="alert"`)은 비어 있어도 항상 있어야 스크린 리더가 새 토스트를 읽어요.
 * 모바일은 하단 탭 위, 데스크탑은 화면 아래쪽 가운데에 떠요.
 */
export function Toaster() {
  const list = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const render = (tone: ToastTone) =>
    list
      .filter((item) => item.tone === tone)
      .map((item) => (
        <div
          key={item.id}
          className={cn(
            "motion-toast-in pointer-events-auto flex max-w-sm items-center gap-2 rounded-control px-4 py-3 text-label shadow-overlay",
            TONES[tone],
          )}
        >
          {tone === "success" ? (
            <Check className="size-5 shrink-0" aria-hidden="true" />
          ) : (
            <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
          )}
          {item.message}
        </div>
      ));

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pb-tabbar lg:pb-8">
      <div role="status" className="flex flex-col items-center gap-2">
        {render("success")}
      </div>
      <div role="alert" className="flex flex-col items-center gap-2">
        {render("error")}
      </div>
    </div>
  );
}
