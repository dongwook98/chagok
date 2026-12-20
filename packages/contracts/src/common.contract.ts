import { z } from "zod";

/** API 오류 코드. HTTP 상태와의 대응은 docs/api/API-SPEC.md 1 */
export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "DEMO_READ_ONLY",
  "NOT_FOUND",
  "CONFLICT",
  "DAY_CLOSED",
  "INSUFFICIENT_STOCK",
  "TOO_MANY_REQUESTS",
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

/** 개발용 목업 시나리오 (`POST /__mock/scenario`). default = 30일치 카페, empty = 새 매장, error = 모든 API가 INTERNAL */
export const MOCK_SCENARIOS = ["default", "empty", "error"] as const;
export const MockScenarioSchema = z.enum(MOCK_SCENARIOS);
export type MockScenario = z.infer<typeof MockScenarioSchema>;
export const MockScenarioInputSchema = z.object({ scenario: MockScenarioSchema });
export type MockScenarioInput = z.infer<typeof MockScenarioInputSchema>;

/** 본문 없는 성공 응답(204 등)의 스키마. 삭제 요청의 `apiFetch`에 넘겨요 */
export const EmptyResponseSchema = z.undefined();

/**
 * 요청 본문이 JSON 객체여야 한다는 공통 규칙. 모든 본문 스키마가 객체라서, 본문이 없거나 깨졌을 때
 * 목업(`request.json()` 실패 → `undefined`)과 api(body-parser 오류)가 이 스키마로 같은 오류를 만들어요.
 */
export const RequestBodyObjectSchema = z.object({});
