import { http } from "msw";
import { HttpResponse } from "msw";

import {
  CreateExpenseCategoryInputSchema,
  ExpenseCategoryEntitySchema,
  ExpenseCategoryListSchema,
  UpdateExpenseCategoryInputSchema,
} from "@chagok/contracts";

import { getDb } from "../db";
import {
  archiveExpenseCategory,
  createExpenseCategory,
  listExpenseCategories,
  updateExpenseCategory,
} from "../operations/expense-categories";
import { parseWith, pathParam, readJson, respond, respondNoContent } from "./helpers";

/** 지출 카테고리 API (API-SPEC 8). 이름 중복·마지막 하나 보관은 `CONFLICT` */
export const expenseCategoryHandlers = [
  http.get("*/api/v1/expense-categories", () =>
    HttpResponse.json(ExpenseCategoryListSchema.parse({ items: listExpenseCategories(getDb()) })),
  ),

  http.post("*/api/v1/expense-categories", async ({ request }) => {
    const body = parseWith(CreateExpenseCategoryInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(createExpenseCategory(getDb(), body.data), ExpenseCategoryEntitySchema, 201);
  }),

  http.patch("*/api/v1/expense-categories/:id", async ({ request, params }) => {
    const body = parseWith(UpdateExpenseCategoryInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(
      updateExpenseCategory(getDb(), pathParam(params, "id"), body.data),
      ExpenseCategoryEntitySchema,
    );
  }),

  http.delete("*/api/v1/expense-categories/:id", ({ params }) =>
    respondNoContent(archiveExpenseCategory(getDb(), pathParam(params, "id"))),
  ),
];
