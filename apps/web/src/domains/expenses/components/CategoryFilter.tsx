"use client";

import { useQuery } from "@tanstack/react-query";

import { expenseCategoryQueries } from "../api/expenses.queries";
import { useExpenseFilterStore } from "../model/filter.store";
import { type CategoryChipOption, CategoryChips } from "./CategoryChips";

const ALL: CategoryChipOption = { value: null, label: "전체" };

/** 카테고리 필터 칩: "전체" + 보관 안 된 카테고리 (EXPENSES 2). 카테고리는 page가 prefetch해요 */
export function CategoryFilter() {
  const categoryId = useExpenseFilterStore((s) => s.categoryId);
  const setCategoryId = useExpenseFilterStore((s) => s.setCategoryId);
  const { data } = useQuery(expenseCategoryQueries.list());
  const options: CategoryChipOption[] = [
    ALL,
    ...(data?.items ?? []).map((category) => ({ value: category.id, label: category.name })),
  ];
  // 고른 카테고리가 설정에서 삭제되면 "전체"로 보여줘요
  const value = options.some((option) => option.value === categoryId) ? categoryId : null;
  return (
    <CategoryChips aria-label="카테고리" options={options} value={value} onChange={setCategoryId} />
  );
}
