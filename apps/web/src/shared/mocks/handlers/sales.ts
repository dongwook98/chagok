import { http } from "msw";
import { HttpResponse } from "msw";

import {
  CreateSalesEntryInputSchema,
  SalesEntrySchema,
  SalesListParamsSchema,
  SalesListSchema,
  SalesSummaryQuerySchema,
  SalesSummarySchema,
  UpdateSalesEntryInputSchema,
} from "@chagok/contracts";

import { todayKst } from "@/shared/lib";

import { getDb } from "../db";
import { createSale, deleteSale, listSales, summarizeSales, updateSale } from "../operations/sales";
import { parseWith, pathParam, readJson, readQuery, respond, respondNoContent } from "./helpers";

/** 매출 API (API-SPEC 6). 마감한 날은 `DAY_CLOSED`, 입력은 contracts 스키마로 검증해요 */
export const salesHandlers = [
  http.get("*/api/v1/sales/summary", ({ request }) => {
    const query = parseWith(SalesSummaryQuerySchema, readQuery(request));
    if (!query.ok) return query.response;
    const summary = summarizeSales(getDb(), query.data.date ?? todayKst());
    return HttpResponse.json(SalesSummarySchema.parse(summary));
  }),

  http.get("*/api/v1/sales", ({ request }) => {
    const query = parseWith(SalesListParamsSchema, readQuery(request));
    if (!query.ok) return query.response;
    return HttpResponse.json(SalesListSchema.parse({ items: listSales(getDb(), query.data) }));
  }),

  http.post("*/api/v1/sales", async ({ request }) => {
    const body = parseWith(CreateSalesEntryInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(createSale(getDb(), body.data, new Date()), SalesEntrySchema, 201);
  }),

  http.patch("*/api/v1/sales/:id", async ({ request, params }) => {
    const body = parseWith(UpdateSalesEntryInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(
      updateSale(getDb(), pathParam(params, "id"), body.data, new Date()),
      SalesEntrySchema,
    );
  }),

  http.delete("*/api/v1/sales/:id", ({ params }) =>
    respondNoContent(deleteSale(getDb(), pathParam(params, "id"), new Date())),
  ),
];
