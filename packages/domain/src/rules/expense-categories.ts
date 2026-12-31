import { DEFAULT_EXPENSE_CATEGORIES, type ExpenseCategory } from "@chagok/contracts";

import { ERROR_MESSAGES } from "../messages";
import { type DomainFailure, type DomainResult, fail, ok } from "../result";

/** 기본값으로 "부가세 공제 대상"을 켜 두는 카테고리 (VAT-ESTIMATE 4절). 인건비·기타는 꺼요 */
const VAT_DEDUCTIBLE_DEFAULTS: ReadonlySet<string> = new Set([
  "재료비",
  "임대료",
  "공과금",
  "소모품",
]);

/** 새 매장의 기본 카테고리 (id 없이). 시드와 가입이 같이 써서 기본값 규칙이 한 곳에만 있어요 */
export function defaultExpenseCategories(): Omit<ExpenseCategory, "id">[] {
  return DEFAULT_EXPENSE_CATEGORIES.map((name, index) => ({
    name,
    sortOrder: index,
    isDefault: true,
    vatDeductible: VAT_DEDUCTIBLE_DEFAULTS.has(name),
  }));
}

/** 이름 중복은 보관되지 않은 카테고리끼리만 따져요 (대소문자·앞뒤 공백 무시) */
export function isDuplicateCategoryName(
  active: ExpenseCategory[],
  name: string,
  exceptId?: string,
): boolean {
  const key = name.trim().toLowerCase();
  return active.some(
    (category) => category.id !== exceptId && category.name.trim().toLowerCase() === key,
  );
}

function duplicateFailure(): DomainFailure {
  const message = ERROR_MESSAGES.CONFLICT_CATEGORY_NAME;
  return fail("CONFLICT", { message, details: [{ path: ["name"], message }] });
}

/** 앞뒤 공백을 지운 이름. 보관되지 않은 카테고리와 겹치면 `CONFLICT` */
export function checkCategoryName(
  active: ExpenseCategory[],
  name: string,
  exceptId?: string,
): DomainResult<string> {
  const trimmed = name.trim();
  return isDuplicateCategoryName(active, trimmed, exceptId) ? duplicateFailure() : ok(trimmed);
}

/** 새 카테고리의 표시 순서: 맨 뒤 */
export function nextCategorySortOrder(active: ExpenseCategory[]): number {
  return Math.max(-1, ...active.map((c) => c.sortOrder)) + 1;
}

/** 마지막 하나는 보관할 수 없어요 (`CONFLICT`) */
export function checkCanArchiveCategory(active: ExpenseCategory[]): DomainResult<null> {
  return active.length <= 1
    ? fail("CONFLICT", { message: ERROR_MESSAGES.CONFLICT_LAST_CATEGORY })
    : ok(null);
}
