"use client";

import { useShallow } from "zustand/react/shallow";

import { VAL } from "@/shared/config";
import { useBusinessDate } from "@/shared/lib";

import { useExpenseFilterStore } from "../model/filter.store";
import { rangeFor, toListParams } from "../model/period";

/**
 * 필터 상태 + 오늘 → 지금 보여줄 기간과 조회 파라미터. 기간이 잘못됐으면(`VAL.range.*`, 미래) `error`가 있고
 * 목록은 마지막으로 유효했던 조건을 계속 보여줘요 (호출하는 쪽이 정해요).
 */
export function useExpenseListParams() {
  const today = useBusinessDate();
  const { preset, custom, categoryId } = useExpenseFilterStore(
    useShallow((s) => ({ preset: s.preset, custom: s.custom, categoryId: s.categoryId })),
  );
  const range = rangeFor(preset, today, custom);
  const result = toListParams(range, categoryId, today, VAL.date.future);
  return { today, preset, range, categoryId, result };
}
