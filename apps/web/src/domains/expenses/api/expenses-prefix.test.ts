import { describe, expect, it } from "vitest";

import { expensesKeys } from "./expenses.queries";

describe("무효화 prefix", () => {
  it("shared/api의 EXPENSES_QUERY_KEY가 expensesKeys.all과 같아요 (closing이 리터럴로 무효화해요)", async () => {
    const { EXPENSES_QUERY_KEY } = await import("@/shared/api");
    expect(EXPENSES_QUERY_KEY).toEqual(expensesKeys.all);
  });
});
