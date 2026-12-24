import { z } from "zod";

import { ActivitySchema } from "./activity.contract";
import { ClosingStatusSchema } from "./closing.contract";
import { InventoryItemSchema } from "./inventory.contract";
import { IsoDateSchema, WonSchema } from "./primitives";
import { SalesByMethodSchema } from "./sales.contract";

const RANGE_MESSAGE = "range는 7 또는 30이어야 해요";

/** 매출 추이 구간(일). 쿼리 문자열은 문자열로 들어오므로 숫자로 바꿔서 7·30만 허용해요 */
export const DASHBOARD_RANGES = [7, 30] as const;
export const DashboardRangeSchema = z.coerce
  .number({ error: RANGE_MESSAGE })
  .pipe(z.union([z.literal(7), z.literal(30)], { error: RANGE_MESSAGE }));
export type DashboardRange = z.output<typeof DashboardRangeSchema>;

/** `GET /dashboard?date=&range=`. `date` 생략 시 서버가 KST 오늘, `range` 생략 시 7 */
export const DashboardQuerySchema = z.object({
  date: IsoDateSchema.optional(),
  range: DashboardRangeSchema.default(7),
});
export type DashboardQuery = z.output<typeof DashboardQuerySchema>;

/** 오늘의 한 줄 인사이트 종류. 우선순위는 domain의 `buildInsights`가 정해요 */
export const INSIGHT_KINDS = ["weekdaySales", "expenseShare", "cashDiffPattern"] as const;
export const InsightKindSchema = z.enum(INSIGHT_KINDS);

/** 인사이트 분위기. 좋은 소식(positive)·살펴볼 것(caution)·그 밖의 사실(neutral) */
export const INSIGHT_TONES = ["positive", "caution", "neutral"] as const;
export const InsightToneSchema = z.enum(INSIGHT_TONES);

/** 오늘의 한 줄 인사이트. 문장(`message`)과 근거 한 줄(`detail`)은 domain이 만들어요 */
export const InsightSchema = z.object({
  kind: InsightKindSchema,
  tone: InsightToneSchema,
  message: z.string().min(1),
  detail: z.string().min(1),
});
export type Insight = z.infer<typeof InsightSchema>;

/** 대시보드에 보여주는 인사이트 최대 개수 */
export const MAX_INSIGHTS = 2;

/** 대시보드 응답 (API-SPEC 5). 합계는 서버가 계산한 값을 그대로 보여줘요 */
export const DashboardSchema = z.object({
  date: IsoDateSchema,
  today: z.object({
    sales: WonSchema,
    expenses: WonSchema,
    salesByMethod: SalesByMethodSchema,
  }),
  /** 오늘 − 어제 매출. 음수일 수 있어요 */
  compareYesterday: z.object({ salesDiff: z.number().int() }),
  monthToDate: z.object({ sales: WonSchema, expenses: WonSchema }),
  closing: z.object({ status: ClosingStatusSchema }),
  /** `range`일, 날짜 오름차순, 매출 없는 날은 `total: 0` */
  salesTrend: z.array(z.object({ date: IsoDateSchema, total: WonSchema })),
  /** 월 누적, 금액 내림차순 */
  expenseByCategory: z.array(
    z.object({ categoryId: z.string().min(1), name: z.string().min(1), amount: WonSchema }),
  ),
  /** 재고 부족(`quantity < minQuantity`) 품목 */
  lowStock: z.array(
    InventoryItemSchema.pick({
      id: true,
      name: true,
      unit: true,
      quantity: true,
      minQuantity: true,
    }),
  ),
  /** 최근 5건 */
  recentActivities: z.array(ActivitySchema).max(5),
  /** 오늘의 한 줄. 우선순위순, 없으면 빈 배열 (004 B) */
  insights: z.array(InsightSchema).max(MAX_INSIGHTS),
});
export type Dashboard = z.infer<typeof DashboardSchema>;
