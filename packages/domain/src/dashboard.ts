import type {
  Activity,
  Closing,
  Dashboard,
  DashboardRange,
  Expense,
  InventoryItem,
  IsoDate,
  SalesEntry,
} from "@chagok/contracts";

import {
  buildExpenseByCategory,
  buildSalesTrend,
  closingStatusOf,
  findLowStock,
  inRange,
  latestActivities,
  sumByMethod,
  sumSales,
} from "./aggregate";
import { addDays, monthStart } from "./date";
import { buildInsights } from "./insights";

/** 대시보드 집계에 필요한 데이터의 부분 */
export type DashboardSource = {
  salesEntries: SalesEntry[];
  expenses: Expense[];
  closings: Closing[];
  inventoryItems: InventoryItem[];
  activities: Activity[];
};
/** API-SPEC 5 `GET /dashboard` 응답을 만들어요 */
export function buildDashboard(
  source: DashboardSource,
  { date, range }: { date: IsoDate; range: DashboardRange },
): Dashboard {
  const todaySales = source.salesEntries.filter((entry) => entry.businessDate === date);
  const yesterday = addDays(date, -1);
  const yesterdaySales = source.salesEntries.filter((entry) => entry.businessDate === yesterday);
  const from = monthStart(date);
  const monthSales = inRange(source.salesEntries, from, date);
  const monthExpenses = inRange(source.expenses, from, date);

  return {
    date,
    today: {
      sales: sumSales(todaySales),
      expenses: source.expenses
        .filter((expense) => expense.businessDate === date)
        .reduce((sum, expense) => sum + expense.amount, 0),
      salesByMethod: sumByMethod(todaySales),
    },
    compareYesterday: { salesDiff: sumSales(todaySales) - sumSales(yesterdaySales) },
    monthToDate: {
      sales: sumSales(monthSales),
      expenses: monthExpenses.reduce((sum, expense) => sum + expense.amount, 0),
    },
    closing: { status: closingStatusOf(source.closings, date) },
    salesTrend: buildSalesTrend(
      inRange(source.salesEntries, addDays(date, -(range - 1)), date),
      date,
      range,
    ),
    expenseByCategory: buildExpenseByCategory(monthExpenses),
    lowStock: findLowStock(source.inventoryItems),
    recentActivities: latestActivities(source.activities, 5),
    insights: buildInsights(source, date),
  };
}
