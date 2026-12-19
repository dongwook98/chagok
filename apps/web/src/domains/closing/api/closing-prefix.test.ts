import { describe, expect, it } from "vitest";

import { closingKeys } from "./closing.queries";

describe("무효화 prefix", () => {
  it("shared/api의 CLOSINGS_QUERY_KEY가 closingKeys.all과 같아요 (store가 리터럴로 무효화해요)", async () => {
    const { CLOSINGS_QUERY_KEY } = await import("@/shared/api");
    expect(CLOSINGS_QUERY_KEY).toEqual(closingKeys.all);
  });
});
