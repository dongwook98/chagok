import { http } from "msw";
import { HttpResponse } from "msw";

import {
  CreateInventoryItemInputSchema,
  CreateStockAdjustmentInputSchema,
  InventoryItemListSchema,
  InventoryItemSchema,
  InventoryListParamsSchema,
  UpdateInventoryItemInputSchema,
} from "@chagok/contracts";

import { getDb } from "../db";
import {
  adjustStock,
  archiveInventoryItem,
  createInventoryItem,
  listInventoryItems,
  updateInventoryItem,
} from "../operations/inventory";
import { parseWith, pathParam, readJson, readQuery, respond, respondNoContent } from "./helpers";

/** 재고 API (API-SPEC 9). 재고가 0 미만이 되는 조정은 `INSUFFICIENT_STOCK`, 마감과는 무관해요 */
export const inventoryHandlers = [
  http.get("*/api/v1/inventory-items", ({ request }) => {
    const query = parseWith(InventoryListParamsSchema, readQuery(request));
    if (!query.ok) return query.response;
    return HttpResponse.json(
      InventoryItemListSchema.parse({ items: listInventoryItems(getDb(), query.data.lowStock) }),
    );
  }),

  http.post("*/api/v1/inventory-items", async ({ request }) => {
    const body = parseWith(CreateInventoryItemInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(createInventoryItem(getDb(), body.data, new Date()), InventoryItemSchema, 201);
  }),

  http.patch("*/api/v1/inventory-items/:id", async ({ request, params }) => {
    const body = parseWith(UpdateInventoryItemInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(
      updateInventoryItem(getDb(), pathParam(params, "id"), body.data, new Date()),
      InventoryItemSchema,
    );
  }),

  http.delete("*/api/v1/inventory-items/:id", ({ params }) =>
    respondNoContent(archiveInventoryItem(getDb(), pathParam(params, "id"))),
  ),

  http.post("*/api/v1/inventory-items/:id/adjustments", async ({ request, params }) => {
    const body = parseWith(CreateStockAdjustmentInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(
      adjustStock(getDb(), pathParam(params, "id"), body.data, new Date()),
      InventoryItemSchema,
      201,
    );
  }),
];
