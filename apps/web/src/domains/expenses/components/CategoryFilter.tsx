"use client";

import { useQuery } from "@tanstack/react-query";

import { expenseCategoryQueries } from "../api/expenses.queries";
import { useExpenseFilterStore } from "../model/filter.store";
import { type CategoryChipOption, CategoryChips } from "./CategoryChips";

const ALL: CategoryChipOption = { value: null, label: "전체" };

/**
 * 카테고리 필터 칩: "전체" + 보관 안 된 카테고리 (EXPENSES 2). 카테고리는 page가 prefetch해요.
 * `value`는 `useExpenseListParams`가 확인한 값(삭제된 카테고리면 `null`)이라 조회 조건과 같아요.
 */
export function CategoryFilter({ value }: { value: string | null }) {
  const setCategoryId = useExpenseFilterStore((s) => s.setCategoryId);
  const { data } = useQuery(expenseCategoryQueries.list());
  const options: CategoryChipOption[] = [
    ALL,
    ...(data?.items ?? []).map((category) => ({ value: category.id, label: category.name })),
  ];
  return (
    <CategoryChips aria-label="카테고리" options={options} value={value} onChange={setCategoryId} />
  );
}
