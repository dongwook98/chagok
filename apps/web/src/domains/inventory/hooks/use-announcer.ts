import { useCallback, useEffect, useRef } from "react";

/** 키 입력·연속 탭마다 읽지 않도록 기다리는 시간 (INPUT-UX 2, INVENTORY 7) */
export const ANNOUNCE_DELAY_MS = 300;

/**
 * 스크린 리더 라이브 영역에 문구를 디바운스해서 써요. 마지막 문구만 읽혀요.
 * 문구는 state가 아니라 라이브 영역 DOM에 직접 써요 (리렌더 없이 외부 시스템=스크린 리더에 전달).
 * `regionRef`는 `<p role="status" aria-live="polite" aria-atomic="true" className="sr-only" />`에 붙여요.
 */
export function useAnnouncer() {
  const regionRef = useRef<HTMLParagraphElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const announce = useCallback((message: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (regionRef.current) regionRef.current.textContent = message;
    }, ANNOUNCE_DELAY_MS);
  }, []);

  return { regionRef, announce };
}
