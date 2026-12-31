import { http } from "msw";
import { HttpResponse } from "msw";

import {
  CreateFixedCostInputSchema,
  FixedCostListSchema,
  FixedCostSchema,
  UpdateFixedCostInputSchema,
} from "@chagok/contracts";

import { getDb } from "../db";
import {
  archiveFixedCost,
  createFixedCost,
  listFixedCosts,
  updateFixedCost,
} from "../operations/fixed-costs";
import { parseWith, pathParam, readJson, respond, respondNoContent } from "./helpers";

/** 월 고정비 API (API-SPEC 8.1). 삭제 = 보관, 없거나 보관된 id는 `NOT_FOUND` */
export const fixedCostHandlers = [
  http.get("*/api/v1/fixed-costs", () =>
    HttpResponse.json(FixedCostListSchema.parse({ items: listFixedCosts(getDb()) })),
  ),

  http.post("*/api/v1/fixed-costs", async ({ request }) => {
    const body = parseWith(CreateFixedCostInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(createFixedCost(getDb(), body.data), FixedCostSchema, 201);
  }),

  http.patch("*/api/v1/fixed-costs/:id", async ({ request, params }) => {
    const body = parseWith(UpdateFixedCostInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(updateFixedCost(getDb(), pathParam(params, "id"), body.data), FixedCostSchema);
  }),

  http.delete("*/api/v1/fixed-costs/:id", ({ params }) =>
    respondNoContent(archiveFixedCost(getDb(), pathParam(params, "id"))),
  ),
];
