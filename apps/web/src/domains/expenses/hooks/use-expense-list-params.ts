"use client";

import { useQuery } from "@tanstack/react-query";
import { useShallow } from "zustand/react/shallow";

import { VAL } from "@/shared/config";
import { useBusinessDate } from "@/shared/lib";

import { expenseCategoryQueries } from "../api/expenses.queries";
import { useExpenseFilterStore } from "../model/filter.store";
import { rangeFor, toListParams } from "../model/period";

/**
 * 필터 상태 + 오늘 → 지금 보여줄 기간과 조회 파라미터. 기간이 잘못됐으면(`VAL.range.*`, 미래) `result.ok`가 false예요.
 * 고른 카테고리가 설정에서 삭제돼 목록에 없으면 "전체"로 봐요 (칩 표시와 조회 조건이 같아요).
 */
export function useExpenseListParams() {
  const today = useBusinessDate();
  const { preset, custom, categoryId } = useExpenseFilterStore(
    useShallow((s) => ({ preset: s.preset, custom: s.custom, categoryId: s.categoryId })),
  );
  const { data: categories } = useQuery(expenseCategoryQueries.list());
  const effectiveCategoryId =
    categoryId !== null && categories && !categories.items.some((c) => c.id === categoryId)
      ? null
      : categoryId;
  const range = rangeFor(preset, today, custom);
  const result = toListParams(range, effectiveCategoryId, today, VAL.date.future);
  return { today, preset, range, categoryId: effectiveCategoryId, result };
}
