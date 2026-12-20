import {
  type ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type { Response } from "express";
import { describe, expect, it, vi } from "vitest";

import { AllExceptionsFilter } from "./all-exceptions.filter";
import { DomainError, toDomainError, TooManyAttemptsError, unwrap } from "./domain-error";

Logger.overrideLogger(false); // 오류 로그가 테스트 출력을 채우지 않게 해요

function run(exception: unknown) {
  const json = vi.fn();
  const status = vi.fn<(code: number) => { json: typeof json }>(() => ({ json }));
  const setHeader = vi.fn<(name: string, value: string) => void>();
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status, setHeader }) as unknown as Response }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return {
    status: status.mock.calls[0]?.[0],
    body: json.mock.calls[0]?.[0],
    headers: setHeader.mock.calls.length > 0 ? Object.fromEntries(setHeader.mock.calls) : undefined,
  };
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

  it("시도 제한은 429 TOO_MANY_REQUESTS와 Retry-After(초, 올림)를 줘요", () => {
    expect(run(new TooManyAttemptsError(61_500))).toEqual({
      status: 429,
      body: {
        error: {
          code: "TOO_MANY_REQUESTS",
          message: "시도가 너무 많아요. 잠시 후 다시 시도해 주세요",
        },
      },
      headers: { "Retry-After": "62" },
    });
    expect(run(new HttpException("x", 429)).body.error.code).toBe("TOO_MANY_REQUESTS");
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

  it("깨진 JSON(body-parser 오류)은 목업처럼 본문 없음으로 보고 스키마 검증 오류(path [])를 줘요", () => {
    const parseError = Object.assign(new SyntaxError("Unexpected token"), {
      type: "entity.parse.failed",
      status: 400,
    });
    const reason = "Invalid input: expected object, received undefined";
    const expected = {
      status: 400,
      body: {
        error: {
          code: "VALIDATION_ERROR",
          message: reason,
          details: [{ path: [], message: reason }],
        },
      },
    };
    expect(run(parseError)).toEqual(expected);
    // Nest는 body-parser의 SyntaxError를 BadRequestException으로 바꿔서 던져요 (실제 요청이 타는 경로)
    expect(run(new BadRequestException("Unexpected token } in JSON"))).toEqual(expected);
    // 경로 인코딩 오류(URIError)는 본문 문제가 아니에요
    // 경로 인코딩 오류(Express 5 router 문구)는 본문 오류가 아니에요
    expect(
      run(new BadRequestException("Failed to decode param '%FF'")).body.error.details,
    ).toBeUndefined();
    expect(run(new BadRequestException("URI malformed")).body.error.details).toBeUndefined();
  });

  it("명세에 없는 4xx는 실제 상태를 유지하고 코드만 VALIDATION_ERROR로 매핑해요", () => {
    for (const status of [413, 415, 422]) {
      const { status: actual, body } = run(new HttpException("x", status));
      expect(actual).toBe(status);
      expect(body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("body-parser처럼 status만 가진 일반 Error도 4xx로 다뤄요 (500·에러 로그 아님)", () => {
    const tooLarge = Object.assign(new Error("request entity too large"), { status: 413 });
    expect(run(tooLarge)).toEqual({
      status: 413,
      body: { error: { code: "VALIDATION_ERROR", message: "입력한 내용을 확인해 주세요" } },
    });
    const badJson = Object.assign(new SyntaxError("Unexpected token"), { statusCode: 400 });
    expect(run(badJson).status).toBe(400);
  });

  it("5xx 상태를 가진 예외는 INTERNAL 500이에요", () => {
    expect(run(Object.assign(new Error("x"), { status: 503 })).status).toBe(500);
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
