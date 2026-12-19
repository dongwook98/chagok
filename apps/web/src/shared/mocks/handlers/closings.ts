import { http, HttpResponse } from "msw";

import { CloseDayInputSchema, ClosingSchema, IsoDateSchema } from "@chagok/contracts";

import { getDb } from "../db";
import { closeDay, getClosing, reopenDay } from "../operations/closing";
import { parseWith, pathParam, readJson, respond } from "./helpers";

/** 마감 API (API-SPEC 10): 조회(미리보기 포함)·마감·재오픈 */
export const closingHandlers = [
  http.get("*/api/v1/closings/:date", ({ params }) => {
    const date = parseWith(IsoDateSchema, pathParam(params, "date"));
    if (!date.ok) return date.response;
    return HttpResponse.json(ClosingSchema.parse(getClosing(getDb(), date.data)));
  }),

  http.post("*/api/v1/closings/:date", async ({ request, params }) => {
    const date = parseWith(IsoDateSchema, pathParam(params, "date"));
    if (!date.ok) return date.response;
    const body = parseWith(CloseDayInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(closeDay(getDb(), date.data, body.data, new Date()), ClosingSchema);
  }),

  http.post("*/api/v1/closings/:date/reopen", ({ params }) => {
    const date = parseWith(IsoDateSchema, pathParam(params, "date"));
    if (!date.ok) return date.response;
    return respond(reopenDay(getDb(), date.data, new Date()), ClosingSchema);
  }),
];
