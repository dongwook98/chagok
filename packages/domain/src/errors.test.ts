import { describe, expect, it } from "vitest";

import { ERROR_CODES } from "@chagok/contracts";

import { buildErrorBody, DEFAULT_ERROR_MESSAGE, ERROR_STATUS, validationErrorBody } from "./errors";

describe("오류 envelope", () => {
  it("모든 오류 코드에 상태와 기본 문구가 있어요", () => {
    for (const code of ERROR_CODES) {
      expect(ERROR_STATUS[code]).toBeGreaterThanOrEqual(400);
      expect(DEFAULT_ERROR_MESSAGE[code].length).toBeGreaterThan(0);
    }
  });

  it("문구를 생략하면 기본 문구, details는 있을 때만 실어요", () => {
    expect(buildErrorBody("NOT_FOUND")).toEqual({
      error: { code: "NOT_FOUND", message: "찾을 수 없어요" },
    });
    expect(buildErrorBody("CONFLICT", { message: "직접 문구", details: [] }).error).toEqual({
      code: "CONFLICT",
      message: "직접 문구",
      details: [],
    });
  });

  it("검증 오류는 첫 사유를 message로, 경로의 symbol은 문자열로 바꿔요", () => {
    const body = validationErrorBody({
      issues: [
        { path: ["a", 0], message: "첫째" },
        { path: [Symbol("s")], message: "둘째" },
      ],
    });
    expect(body.error.message).toBe("첫째");
    expect(body.error.details).toEqual([
      { path: ["a", 0], message: "첫째" },
      { path: ["Symbol(s)"], message: "둘째" },
    ]);
  });

  it("사유가 없으면 기본 문구예요", () => {
    expect(validationErrorBody({ issues: [] }).error.message).toBe("입력한 내용을 확인해 주세요");
  });
});
