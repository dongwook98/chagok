import { z } from "zod";

import { MAX_WON, WonSchema } from "./primitives";
import { VAL } from "./validation";

export const BUSINESS_TYPES = ["cafe", "dessert", "bakery", "restaurant", "etc"] as const;
export const BusinessTypeSchema = z.enum(BUSINESS_TYPES);
export type BusinessType = z.infer<typeof BusinessTypeSchema>;

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  cafe: "카페",
  dessert: "디저트",
  bakery: "베이커리",
  restaurant: "음식점",
  etc: "기타",
};

/** 과세 유형. `unknown`은 아직 고르지 않았거나 모른다는 뜻이에요 (VAT-ESTIMATE) */
export const TAX_TYPES = ["unknown", "general", "simplified", "exempt"] as const;
export const TaxTypeSchema = z.enum(TAX_TYPES);
export type TaxType = z.infer<typeof TaxTypeSchema>;

export const TAX_TYPE_LABELS: Record<TaxType, string> = {
  unknown: "모름",
  general: "일반",
  simplified: "간이",
  exempt: "면세",
};

/** 매장 (DATA-MODEL 3.2). `userId`·`createdAt`은 응답에 싣지 않아요 */
export const StoreSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, { error: "매장 이름을 입력해 주세요" }).max(30, {
    error: "매장 이름은 30자까지 입력할 수 있어요",
  }),
  businessType: BusinessTypeSchema,
  taxType: TaxTypeSchema,
  /** 마감 화면 시작 시재의 기본값 */
  defaultStartingCash: WonSchema,
});
export type Store = z.infer<typeof StoreSchema>;

/** `PATCH /store`: 바꿀 필드만 보내요 (하나는 있어야 해요) */
export const UpdateStoreInputSchema = z
  .object({
    name: z
      .string({ error: VAL.storeName.required })
      .trim()
      .min(1, { error: VAL.storeName.required })
      .max(30, { error: VAL.storeName.max })
      .optional(),
    businessType: z.enum(BUSINESS_TYPES, { error: VAL.businessType.required }).optional(),
    taxType: z.enum(TAX_TYPES, { error: VAL.taxType.required }).optional(),
    defaultStartingCash: z
      .number({ error: VAL.defaultStartingCash.min })
      .int({ error: VAL.defaultStartingCash.min })
      .min(0, { error: VAL.defaultStartingCash.min })
      .max(MAX_WON, { error: VAL.sale.amount.max })
      .optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    error: VAL.update.empty,
  });
export type UpdateStoreInput = z.input<typeof UpdateStoreInputSchema>;
