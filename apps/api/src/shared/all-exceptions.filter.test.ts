import { type ArgumentsHost, ForbiddenException, Logger, NotFoundException } from "@nestjs/common";
import type { Response } from "express";
import { describe, expect, it, vi } from "vitest";

import { AllExceptionsFilter } from "./all-exceptions.filter";
import { DomainError, toDomainError, unwrap } from "./domain-error";

Logger.overrideLogger(false); // 오류 로그가 테스트 출력을 채우지 않게 해요

function run(exception: unknown) {
  const json = vi.fn();
  const status = vi.fn<(code: number) => { json: typeof json }>(() => ({ json }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) as unknown as Response }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: status.mock.calls[0]?.[0], body: json.mock.calls[0]?.[0] };
}

describe("AllExceptionsFilter", () => {
  it("DomainError를 코드별 상태·기본 문구로 바꿔요", () => {
    expect(run(new DomainError("DAY_CLOSED"))).toEqual({
      status: 409,
      body: {
        error: {
          code: "DAY_CLOSED",
          message: "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요",
        },
      },
    });
  });

  it("DomainError의 문구와 details를 유지해요", () => {
    const details = [{ path: ["name"], message: "이미 있어요" }];
    expect(run(new DomainError("CONFLICT", "이미 있어요", details))).toEqual({
      status: 409,
      body: { error: { code: "CONFLICT", message: "이미 있어요", details } },
    });
  });

  it("Nest의 NotFound·Forbidden은 코드로 바꾸고 내부 문구는 숨겨요", () => {
    expect(run(new NotFoundException("Cannot GET /x"))).toEqual({
      status: 404,
      body: { error: { code: "NOT_FOUND", message: "찾을 수 없어요" } },
    });
    expect(run(new ForbiddenException()).status).toBe(403);
  });

  it("알 수 없는 예외는 INTERNAL 500이에요", () => {
    const { status, body } = run(new Error("secret"));
    expect(status).toBe(500);
    expect(body.error.code).toBe("INTERNAL");
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("Error가 아닌 값을 던져도 INTERNAL 500이에요", () => {
    expect(run("문자열").status).toBe(500);
  });
});

describe("domain 결과 변환", () => {
  it("실패 결과는 DomainError가 돼요", () => {
    const error = toDomainError({ ok: false, code: "NOT_FOUND", message: "없어요" });
    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe("없어요");
  });

  it("unwrap은 성공이면 값을, 실패면 던져요", () => {
    expect(unwrap({ ok: true, value: 3 })).toBe(3);
    expect(() => unwrap({ ok: false, code: "CONFLICT" })).toThrow(DomainError);
  });
});
