import { MAX_QUANTITY, VAL } from "@chagok/contracts";

import { addQuantity, hasAtMostTwoDecimals, toCenti } from "@/shared/lib";

export type AdjustDirection = "decrease" | "increase";

/** 방향 기본값 (QUICK-ENTRY 6 재고 조정 폼). 늘리기는 재고 부족 오류가 나지 않는 쪽이에요 */
export const DEFAULT_DIRECTION: AdjustDirection = "increase";

/**
 * 입력 중인 수량 문자열(`"1.5"`, `"2."`, `""`) → 숫자. 비었거나 형식이 틀리면 `null`이에요.
 * 끝의 소수점(`"2."`)은 아직 입력 중이라 2로 봐요.
 */
export function parseQuantityText(text: string): number | null {
  if (text === "" || text === "." || !hasAtMostTwoDecimals(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

export type AdjustPreview =
  /** 저장할 수 있어요. `delta`는 부호가 붙은 증감량, `after`는 조정 후 수량 (centi 정수 산술) */
  | { valid: true; delta: number; after: number }
  /** 저장할 수 없어요. `error`는 필드 오류 문구 (`VAL.*`), `after`는 보여줄 수 있으면 조정 후 수량 */
  | { valid: false; error: string; after: number | null };

/**
 * 재고 조정 폼의 미리보기와 검증 (QUICK-ENTRY 6). 화면 표시용 계산이라 저장되는 값은 서버 응답이에요.
 * - 수량 ≠ 0, 소수 둘째 자리까지 (`VAL.delta.required` `VAL.quantity.decimals`)
 * - 줄이기는 현재 수량 이하만 (`VAL.delta.insufficient`)
 * - 늘린 결과가 최대 수량을 넘으면 `VAL.quantity.max`
 */
export function getAdjustPreview({
  current,
  text,
  direction,
}: {
  current: number;
  text: string;
  direction: AdjustDirection;
}): AdjustPreview {
  if (!hasAtMostTwoDecimals(text))
    return { valid: false, error: VAL.quantity.decimals, after: null };
  const amount = parseQuantityText(text);
  if (amount === null || toCenti(amount) === 0)
    return { valid: false, error: VAL.delta.required, after: null };
  const delta = direction === "increase" ? amount : -amount;
  const after = addQuantity(current, delta);
  if (toCenti(after) < 0) return { valid: false, error: VAL.delta.insufficient, after: null };
  if (toCenti(after) > toCenti(MAX_QUANTITY))
    return { valid: false, error: VAL.quantity.max, after: null };
  return { valid: true, delta: addQuantity(0, delta), after };
}
