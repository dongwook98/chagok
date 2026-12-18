import { http, HttpResponse } from "msw";

import { ClosingSchema, IsoDateSchema } from "@chagok/contracts";

import { getDb } from "../db";
import { getClosing } from "../operations/closing";
import { parseWith, pathParam } from "./helpers";

/**
 * `GET /closings/:date` (API-SPEC 10) 읽기 전용. 매출·지출 화면이 마감 여부를 알아야 해서 먼저 만들었어요.
 * 마감·재오픈(POST)은 마감 슬라이스에서 이 파일에 더해요.
 */
export const closingHandlers = [
  http.get("*/api/v1/closings/:date", ({ params }) => {
    const date = parseWith(IsoDateSchema, pathParam(params, "date"));
    if (!date.ok) return date.response;
    return HttpResponse.json(ClosingSchema.parse(getClosing(getDb(), date.data)));
  }),
];
