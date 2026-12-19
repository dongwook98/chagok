import { Body, Controller, Get, Post } from "@nestjs/common";

import { CreateSalesEntryInputSchema } from "@chagok/contracts";
import { fail } from "@chagok/domain";

import { Public } from "../../src/auth/public.decorator";
import { DomainError, unwrap } from "../../src/shared/domain-error";
import { ZodValidationPipe } from "../../src/shared/zod-validation.pipe";

/** 파이프·필터를 e2e로 확인하는 테스트 전용 컨트롤러예요 (제품 모듈에는 없어요). 스키마는 contracts 것을 그대로 써요 */
@Public()
@Controller("__test__")
export class TestController {
  @Post("echo")
  echo(@Body(new ZodValidationPipe(CreateSalesEntryInputSchema)) body: unknown) {
    return body;
  }

  @Get("domain-error")
  domainError(): never {
    throw new DomainError("DAY_CLOSED");
  }

  @Get("custom-message")
  customMessage(): never {
    throw new DomainError("CONFLICT", "이미 있는 카테고리예요", [
      { path: ["name"], message: "이미 있는 카테고리예요" },
    ]);
  }

  @Get("unwrap-failure")
  unwrapFailure(): never {
    return unwrap(fail("INSUFFICIENT_STOCK"));
  }

  @Get("boom")
  boom(): never {
    throw new Error("비밀 정보가 담긴 내부 오류: password=hunter2");
  }
}
