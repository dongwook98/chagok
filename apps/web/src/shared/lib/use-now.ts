"use client";

import { useSyncExternalStore } from "react";

const TICK_MS = 30_000;

let now: Date | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    now = new Date();
    timer = setInterval(() => {
      now = new Date();
      listeners.forEach((notify) => notify());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
      now = null;
    }
  };
}

/**
 * 현재 시각 (30초마다 갱신). 서버 렌더·hydration에서는 `null`이에요.
 * 렌더 중에 `new Date()`를 읽으면 서버 HTML과 달라져서 hydration 오류가 나요 (RENDERING 3).
 * 상대 시간처럼 "지금"이 필요한 표시는 `null`일 때 비워 두고 그린 뒤에 채워요.
 */
export function useNow(): Date | null {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => null,
  );
}
