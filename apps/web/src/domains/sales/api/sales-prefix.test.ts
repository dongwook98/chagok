import { describe, expect, it } from "vitest";

import { salesKeys } from "./sales.queries";

describe("무효화 prefix", () => {
  it("shared/api의 SALES_QUERY_KEY가 salesKeys.all과 같아요 (closing이 리터럴로 무효화해요)", async () => {
    const { SALES_QUERY_KEY } = await import("@/shared/api");
    expect(SALES_QUERY_KEY).toEqual(salesKeys.all);
  });
});
