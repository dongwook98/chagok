import { describe, expect, it } from "vitest";

import { ERR } from "../config";
import { ApiError } from "./ApiError";
import { getErrorMessage } from "./error-message";

const make = (code: ApiError["code"], message = "서버 문구") =>
  new ApiError({ code, message, status: 409 });

describe("getErrorMessage", () => {
  it.each([
    ["DAY_CLOSED", ERR.DAY_CLOSED],
    ["INSUFFICIENT_STOCK", ERR.INSUFFICIENT_STOCK],
    ["TOO_MANY_REQUESTS", ERR.TOO_MANY_REQUESTS],
    ["DEMO_READ_ONLY", ERR.DEMO_READ_ONLY],
    ["NOT_FOUND", ERR.NOT_FOUND],
    ["NETWORK", ERR.NETWORK],
    ["INTERNAL", ERR.INTERNAL],
    ["VALIDATION_ERROR", ERR.VALIDATION_ERROR],
  ] as const)("%s는 UX-WRITING 문구예요", (code, message) => {
    expect(getErrorMessage(make(code))).toBe(message);
  });

  it("CONFLICT는 세부 문구일 때만 서버 message를 써요", () => {
    expect(getErrorMessage(make("CONFLICT", ERR.CONFLICT_CATEGORY_NAME))).toBe(
      ERR.CONFLICT_CATEGORY_NAME,
    );
    expect(getErrorMessage(make("CONFLICT", "이미 처리된 요청이에요"))).toBe(ERR.CONFLICT);
  });

  it("ApiError가 아니면 INTERNAL이에요", () => {
    expect(getErrorMessage(new Error("boom"))).toBe(ERR.INTERNAL);
    expect(getErrorMessage(undefined)).toBe(ERR.INTERNAL);
  });
});
