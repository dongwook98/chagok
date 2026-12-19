import { describe, expect, it } from "vitest";

import { authKeys } from "./auth.queries";

describe("무효화 prefix", () => {
  it("shared/api의 AUTH_ME_QUERY_KEY가 authKeys.me와 같아요 (store가 리터럴로 무효화해요)", async () => {
    const { AUTH_ME_QUERY_KEY } = await import("@/shared/api");
    expect(AUTH_ME_QUERY_KEY).toEqual(authKeys.me);
  });
});
