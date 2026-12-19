import { http, HttpResponse } from "msw";

import { StoreSchema, UpdateStoreInputSchema } from "@chagok/contracts";

import { getDb } from "../db";
import { getStore, updateStore } from "../operations/store";
import { parseWith, readJson, respond } from "./helpers";

/** 매장 API (API-SPEC 4) */
export const storeHandlers = [
  http.get("*/api/v1/store", () => HttpResponse.json(StoreSchema.parse(getStore(getDb())))),

  http.patch("*/api/v1/store", async ({ request }) => {
    const body = parseWith(UpdateStoreInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(updateStore(getDb(), body.data), StoreSchema);
  }),
];
