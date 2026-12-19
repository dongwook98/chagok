import { Injectable, PipeTransform } from "@nestjs/common";
import type { z } from "zod";

import { validationErrorBody } from "@chagok/domain";

import { DomainError } from "./domain-error";

/**
 * contracts 스키마로 요청 값(본문·쿼리·경로)을 검증해요. 실패하면 목업과 같은
 * `VALIDATION_ERROR` envelope(첫 사유를 message로, 전체를 details로)이 나가요.
 * 사용: `@Body(new ZodValidationPipe(CreateSaleInputSchema)) input: CreateSaleInput`
 */
@Injectable()
export class ZodValidationPipe<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): z.output<S> {
    const parsed = this.schema.safeParse(value);
    if (parsed.success) return parsed.data;
    const { message, details } = validationErrorBody(parsed.error).error;
    throw new DomainError("VALIDATION_ERROR", message, details);
  }
}
