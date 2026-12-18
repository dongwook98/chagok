import { z } from "zod";

/** 금액 상한 (DATA-MODEL 2). 입력 스키마가 검사해요 */
export const MAX_WON = 9_999_999_999;

/** 원화 금액. 0 이상의 정수 (소수점 없음). 표기는 UI에서 `482,000원` */
export const WonSchema = z.number().int().nonnegative();
export type Won = z.infer<typeof WonSchema>;

/** 달력에 있는 날짜인지 (2026-02-31 같은 값을 걸러요) */
function isRealDate(value: string): boolean {
  const [year = 0, month = 0, day = 0] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** ISO 날짜 문자열 (YYYY-MM-DD). 형식과 실제 달력 날짜를 둘 다 검증해요 */
export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD 형식이어야 해요")
  .refine(isRealDate, { error: "존재하는 날짜여야 해요" });
export type IsoDate = z.infer<typeof IsoDateSchema>;

export const PAYMENT_METHODS = ["card", "cash", "transfer", "delivery"] as const;
export const PaymentMethodSchema = z.enum(PAYMENT_METHODS);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: "카드",
  cash: "현금",
  transfer: "계좌이체",
  delivery: "배달앱",
};

/** 기본 지출 카테고리 이름 (가입 시 시드, 설정에서 추가·이름 변경 가능). 엔티티는 expenses.contract.ts */
export const DEFAULT_EXPENSE_CATEGORIES = [
  "재료비",
  "인건비",
  "임대료",
  "공과금",
  "소모품",
  "기타",
] as const;
