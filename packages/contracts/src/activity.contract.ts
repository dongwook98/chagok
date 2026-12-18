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
