import { z } from "zod";

export const ACTIVITY_TYPES = [
  "sale.created",
  "sale.updated",
  "sale.deleted",
  "expense.created",
  "expense.updated",
  "expense.deleted",
  "stock.adjusted",
  "item.created",
  "day.closed",
  "day.reopened",
] as const;
export const ActivityTypeSchema = z.enum(ACTIVITY_TYPES);
export type ActivityType = z.infer<typeof ActivityTypeSchema>;

/** 운영 기록 (DATA-MODEL 3.9, append-only). `summary`는 해요체 문구, `refId`는 대상 리소스 id(마감은 날짜) */
export const ActivitySchema = z.object({
  id: z.string().min(1),
  type: ActivityTypeSchema,
  summary: z.string().min(1),
  refId: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type Activity = z.infer<typeof ActivitySchema>;

/** `GET /activities` 한 페이지 크기 (API-SPEC 11) */
export const ACTIVITY_PAGE_DEFAULT_LIMIT = 20;
export const ACTIVITY_PAGE_MAX_LIMIT = 50;

const LIMIT_MESSAGE = `limit은 1~${ACTIVITY_PAGE_MAX_LIMIT} 사이의 정수여야 해요`;

/**
 * `GET /activities?limit=&cursor=`. 쿼리 문자열은 문자열로 들어오므로 `limit`은 숫자로 바꿔요.
 * `cursor`는 이전 응답의 `nextCursor` 그대로 보내는 불투명 문자열이에요 (모양은 서버만 알아요).
 */
export const ActivitiesQuerySchema = z.object({
  limit: z.coerce
    .number({ error: LIMIT_MESSAGE })
    .int({ error: LIMIT_MESSAGE })
    .min(1, { error: LIMIT_MESSAGE })
    .max(ACTIVITY_PAGE_MAX_LIMIT, { error: LIMIT_MESSAGE })
    .default(ACTIVITY_PAGE_DEFAULT_LIMIT),
  cursor: z
    .string({ error: "cursor가 올바르지 않아요" })
    .min(1, { error: "cursor가 올바르지 않아요" })
    .optional(),
});
export type ActivitiesQuery = z.output<typeof ActivitiesQuerySchema>;

/** `GET /activities` 응답: 최신순 한 페이지. 마지막 페이지는 `nextCursor: null` */
export const ActivityPageSchema = z.object({
  items: z.array(ActivitySchema),
  nextCursor: z.string().min(1).nullable(),
});
export type ActivityPage = z.infer<typeof ActivityPageSchema>;
