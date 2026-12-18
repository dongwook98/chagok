import {
  CreateInventoryItemInputSchema,
  type InventoryItem,
  type InventoryUnit,
  UpdateInventoryItemInputSchema,
} from "@chagok/contracts";

import { parseQuantityText } from "./adjust-preview";

/** 품목 추가·편집 폼 값. 수량은 입력 중인 문자열 그대로 두고 제출할 때 숫자로 바꿔요 (DOMAIN 4) */
export type ItemFormValues = {
  name: string;
  unit: InventoryUnit;
  quantity: string;
  minQuantity: string;
};

export type ItemFormField = keyof ItemFormValues;

export const ITEM_FORM_FIELDS: readonly ItemFormField[] = [
  "name",
  "unit",
  "quantity",
  "minQuantity",
];

export function isItemFormField(value: unknown): value is ItemFormField {
  return typeof value === "string" && (ITEM_FORM_FIELDS as readonly string[]).includes(value);
}

/** 추가 폼 기본값 (단위는 개). 편집은 품목 값에서 시작해요 */
export function itemFormDefaults(item?: InventoryItem): ItemFormValues {
  if (!item) return { name: "", unit: "ea", quantity: "", minQuantity: "" };
  return {
    name: item.name,
    unit: item.unit,
    quantity: String(item.quantity),
    minQuantity: String(item.minQuantity),
  };
}

/** 비었거나 형식이 틀리면 `NaN`이라 스키마가 필드 오류(`VAL.*.min`)를 내요. 편집 폼의 선택 필드도 비우면 오류예요 */
function toNumber(text: string): number {
  return parseQuantityText(text.trim()) ?? Number.NaN;
}

type Errors = Partial<Record<ItemFormField, string>>;

function collectErrors(issues: readonly { path: PropertyKey[]; message: string }[]): Errors {
  const errors: Errors = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (isItemFormField(field) && !errors[field]) errors[field] = issue.message;
  }
  return errors;
}

/**
 * 폼 값 → contracts 스키마로 검증한 요청 본문. 스키마는 contracts에만 있어요 (AGENTS.md).
 * - 추가: `CreateInventoryItemInputSchema` (현재 수량 포함)
 * - 편집: `UpdateInventoryItemInputSchema` (수량은 조정으로만 바꿔서 보내지 않아요)
 */
export function parseItemForm(
  values: ItemFormValues,
  mode: "create",
):
  | { ok: true; input: ReturnType<typeof CreateInventoryItemInputSchema.parse> }
  | { ok: false; errors: Errors };
export function parseItemForm(
  values: ItemFormValues,
  mode: "edit",
):
  | { ok: true; input: ReturnType<typeof UpdateInventoryItemInputSchema.parse> }
  | { ok: false; errors: Errors };
export function parseItemForm(values: ItemFormValues, mode: "create" | "edit") {
  const common = {
    name: values.name,
    unit: values.unit,
    minQuantity: toNumber(values.minQuantity),
  };
  const result =
    mode === "create"
      ? CreateInventoryItemInputSchema.safeParse({ ...common, quantity: toNumber(values.quantity) })
      : UpdateInventoryItemInputSchema.safeParse(common);
  if (result.success) return { ok: true, input: result.data };
  return { ok: false, errors: collectErrors(result.error.issues) };
}
