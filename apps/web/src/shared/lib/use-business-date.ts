"use client";

import { useSyncExternalStore } from "react";

import type { IsoDate } from "@chagok/contracts";

import { msUntilKstMidnight, todayKst } from "./date";

/** 자정 직후에 확실히 다음 날이 되도록 조금 더 기다려요 */
const MIDNIGHT_BUFFER_MS = 100;

/**
 * 다음 KST 자정에 타이머로, 탭이 다시 보일 때(`visibilitychange`)도 오늘 값을 다시 읽어요.
 * 백그라운드 탭에서는 타이머가 늦어질 수 있어서 둘 다 써요 (DOMAIN 2). 값이 같으면 리렌더되지 않아요.
 */
function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  function schedule() {
    timer = setTimeout(() => {
      onChange();
      schedule();
    }, msUntilKstMidnight() + MIDNIGHT_BUFFER_MS);
  }
  schedule();
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/**
 * 오늘 영업일 (KST). 상태로 저장하지 않고 외부 시계에서 읽어요 (STATE 2).
 * 서버 렌더·hydration에서는 서버가 계산한 값과 같은 `todayKst()`를 써서 쿼리 키가 어긋나지 않아요.
 */
export function useBusinessDate(): IsoDate {
  return useSyncExternalStore(subscribe, todayKst, todayKst);
}
