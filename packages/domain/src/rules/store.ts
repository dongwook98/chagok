import type { Store, UpdateStoreInput } from "@chagok/contracts";

/** 보낸 필드만 바꿔요 (이름은 앞뒤 공백을 지워요) */
export function applyStoreUpdate(store: Store, input: UpdateStoreInput): Store {
  return {
    ...store,
    ...(input.name === undefined ? {} : { name: input.name.trim() }),
    ...(input.businessType === undefined ? {} : { businessType: input.businessType }),
    ...(input.taxType === undefined ? {} : { taxType: input.taxType }),
    ...(input.defaultStartingCash === undefined
      ? {}
      : { defaultStartingCash: input.defaultStartingCash }),
  };
}
