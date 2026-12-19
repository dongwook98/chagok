import { describe, expect, it } from "vitest";
import { z } from "zod";

import { DomainError } from "./domain-error";
import { ZodValidationPipe } from "./zod-validation.pipe";

const Schema = z.object({
  name: z.string({ error: "이름을 입력해 주세요" }).min(1, { error: "이름을 입력해 주세요" }),
  tags: z.array(z.number({ error: "숫자만 입력해 주세요" })),
});

describe("ZodValidationPipe", () => {
  const pipe = new ZodValidationPipe(Schema);

  it("통과하면 파싱된 값을 돌려줘요", () => {
    const value = { name: "카페", tags: [1, 2] };
    expect(pipe.transform(value)).toEqual(value);
  });

  it("실패하면 첫 사유를 message로, 전체를 details로 담은 VALIDATION_ERROR를 던져요", () => {
    try {
      pipe.transform({ name: "", tags: [1, "x"] });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      const domainError = error as DomainError;
      expect(domainError.code).toBe("VALIDATION_ERROR");
      expect(domainError.message).toBe("이름을 입력해 주세요");
      expect(domainError.details).toEqual([
        { path: ["name"], message: "이름을 입력해 주세요" },
        { path: ["tags", 1], message: "숫자만 입력해 주세요" },
      ]);
    }
  });

  it("본문이 없으면(undefined) 검증 오류예요", () => {
    expect(() => pipe.transform(undefined)).toThrow(DomainError);
  });
});
