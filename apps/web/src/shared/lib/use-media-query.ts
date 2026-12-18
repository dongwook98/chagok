"use client";

import { useSyncExternalStore } from "react";

/** 시트(`BottomSheet`)와 다이얼로그(`Dialog`)를 가르는 기준 = 금액 입력 방식(키패드/직접 입력)을 가르는 기준 (INPUT-UX 1) */
export const WIDE_QUERY = "(min-width: 768px)";

/**
 * CSS 미디어 쿼리 결과를 구독해요 (`matchMedia`). 서버·`matchMedia`가 없는 환경(jsdom)에서는 `false`예요.
 * 렌더 중 `window`를 읽으면 hydration이 어긋나서 `useSyncExternalStore`로 읽어요 (RENDERING 3).
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () =>
      typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false,
    () => false,
  );
}
