import { describe, expect, it } from "vitest";

import { CreateSalesEntryInputSchema, VAL } from "@chagok/contracts";

import { DomainError } from "./domain-error";
import { ZodValidationPipe } from "./zod-validation.pipe";

const VALID = { businessDate: "2026-12-18", card: 1000, cash: 0, transfer: 0, delivery: 0 };

function catchError(run: () => unknown): DomainError {
  try {
    run();
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error("검증 오류가 나야 해요");
}

describe("ZodValidationPipe (contracts 스키마)", () => {
  const pipe = new ZodValidationPipe(CreateSalesEntryInputSchema);

  it("통과하면 파싱된 값을 돌려줘요", () => {
    expect(pipe.transform(VALID)).toMatchObject(VALID);
  });

  it("실패하면 첫 사유를 message로, 전체를 details로 담은 VALIDATION_ERROR를 던져요", () => {
    const error = catchError(() => pipe.transform({ ...VALID, card: -1, cash: 1.5 }));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe(VAL.sale.amount.min);
    expect(error.details).toEqual([
      { path: ["card"], message: VAL.sale.amount.min },
      { path: ["cash"], message: VAL.sale.amount.min },
    ]);
  });

  it("규칙 위반(금액이 모두 0)은 path가 total이에요", () => {
    const error = catchError(() => pipe.transform({ ...VALID, card: 0 }));
    expect(error.details).toEqual([{ path: ["total"], message: VAL.sale.anyPositive }]);
  });

  it("본문이 없으면(undefined) 검증 오류예요", () => {
    expect(catchError(() => pipe.transform(undefined)).code).toBe("VALIDATION_ERROR");
  });
});
