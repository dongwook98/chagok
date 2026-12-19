"use client";

import { useEffect } from "react";

import { WIDE_QUERY } from "@/shared/lib";

/**
 * 첫 진입 때 이메일에 포커스 (AUTH 5). 넓은 화면에서만 — 모바일은 키보드가 로고·제목을 가리지 않게 사용자가 직접 탭해요.
 * 처음 한 번만 확인해요 (창 크기가 바뀌어도 다시 옮기지 않아요).
 */
export function useInitialEmailFocus(focus: () => void) {
  useEffect(() => {
    if (typeof window.matchMedia === "function" && window.matchMedia(WIDE_QUERY).matches) focus();
    // 마운트 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
