"use client";

import {
  createContext,
  createElement,
  type ReactNode,
  useContext,
  useSyncExternalStore,
} from "react";

import type { IsoDate } from "@chagok/contracts";
import { msUntilKstMidnight, todayKst } from "@chagok/domain";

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

/** 서버가 요청 시점에 계산한 영업일. hydration 스냅샷으로만 써요 */
const ServerBusinessDateContext = createContext<IsoDate | null>(null);

/**
 * 서버 컴포넌트가 계산한 영업일(prefetch에 쓴 값과 같은 값)을 클라이언트에 내려줘요.
 * 기기 시계가 어긋나 있거나 자정 근처여도 hydration 값과 prefetch 키가 서버 기준으로 맞아요.
 */
export function BusinessDateProvider({ date, children }: { date: IsoDate; children: ReactNode }) {
  return createElement(ServerBusinessDateContext.Provider, { value: date }, children);
}

/**
 * 오늘 영업일 (KST). 상태로 저장하지 않고 외부 시계에서 읽어요 (STATE 2).
 * 서버 렌더·hydration에서는 `BusinessDateProvider`가 내려준 서버의 날짜를 써서 쿼리 키가 어긋나지 않고,
 * hydration 뒤에는 타이머·`visibilitychange`로 클라이언트 시계의 오늘로 넘어가요. (Provider가 없으면 `todayKst()`)
 */
export function useBusinessDate(): IsoDate {
  const serverDate = useContext(ServerBusinessDateContext);
  return useSyncExternalStore(subscribe, todayKst, () => serverDate ?? todayKst());
}
