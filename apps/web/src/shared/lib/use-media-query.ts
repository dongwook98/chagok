"use client";

import { useMemo, useSyncExternalStore } from "react";

/** 시트(`BottomSheet`)와 다이얼로그(`Dialog`)를 가르는 기준 = 금액 입력 방식(키패드/직접 입력)을 가르는 기준 (INPUT-UX 1) */
export const WIDE_QUERY = "(min-width: 768px)";

const canMatch = () => typeof window !== "undefined" && typeof window.matchMedia === "function";

/**
 * CSS 미디어 쿼리 결과를 구독해요 (`matchMedia`). 서버·`matchMedia`가 없는 환경에서는 `false`예요. 테스트는 `vitest.setup.ts`의 전역 스텁이 항상 `false`를 줘요.
 * 렌더 중 `window`를 읽으면 hydration이 어긋나서 `useSyncExternalStore`로 읽어요 (RENDERING 3).
 * `subscribe`·`getSnapshot`은 쿼리마다 한 번만 만들어서 렌더마다 다시 구독하지 않아요.
 */
export function useMediaQuery(query: string): boolean {
  const [subscribe, getSnapshot] = useMemo(
    () =>
      [
        (onChange: () => void) => {
          if (!canMatch()) return () => undefined;
          const list = window.matchMedia(query);
          list.addEventListener("change", onChange);
          return () => list.removeEventListener("change", onChange);
        },
        () => (canMatch() ? window.matchMedia(query).matches : false),
      ] as const,
    [query],
  );
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const getServerSnapshot = () => false;
