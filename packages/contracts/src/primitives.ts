import { z } from "zod";

/** 원화 금액. 0 이상의 정수 (소수점 없음). 표기는 UI에서 `482,000원` */
export const WonSchema = z.number().int().nonnegative();
export type Won = z.infer<typeof WonSchema>;

/** ISO 날짜 문자열 (YYYY-MM-DD) */
export const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD 형식이어야 해요");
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

/** 기본 지출 카테고리 (설정에서 추가·이름 변경 가능) */
export const DEFAULT_EXPENSE_CATEGORIES = [
  "재료비",
  "인건비",
  "임대료",
  "공과금",
  "소모품",
  "기타",
] as const;
export const ExpenseCategorySchema = z.string().min(1);
export type ExpenseCategory = z.infer<typeof ExpenseCategorySchema>;
