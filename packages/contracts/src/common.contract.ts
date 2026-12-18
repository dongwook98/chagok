import { z } from "zod";

/** API 오류 코드. HTTP 상태와의 대응은 docs/api/API-SPEC.md 1 */
export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "DAY_CLOSED",
  "INSUFFICIENT_STOCK",
  "INTERNAL",
] as const;
export const ErrorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

/** 오류 응답 envelope: `{ error: { code, message, details? } }` */
export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
    details: z
      .array(z.object({ path: z.array(z.union([z.string(), z.number()])), message: z.string() }))
      .optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;

/** 개발용 `GET /health` 응답 */
export const HealthSchema = z.object({
  ok: z.literal(true),
  serverTime: z.iso.datetime(),
});
export type Health = z.infer<typeof HealthSchema>;
