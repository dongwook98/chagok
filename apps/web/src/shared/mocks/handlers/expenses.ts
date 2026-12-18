import { http } from "msw";
import { HttpResponse } from "msw";

import {
  CreateExpenseInputSchema,
  ExpenseListParamsSchema,
  ExpenseListSchema,
  ExpenseSchema,
  UpdateExpenseInputSchema,
} from "@chagok/contracts";

import { getDb } from "../db";
import { createExpense, deleteExpense, listExpenses, updateExpense } from "../operations/expenses";
import { parseWith, pathParam, readJson, readQuery, respond, respondNoContent } from "./helpers";

/** 지출 API (API-SPEC 7). 마감한 날은 `DAY_CLOSED`, 보관된 카테고리로 새 지출은 `VALIDATION_ERROR` */
export const expensesHandlers = [
  http.get("*/api/v1/expenses", ({ request }) => {
    const query = parseWith(ExpenseListParamsSchema, readQuery(request));
    if (!query.ok) return query.response;
    return HttpResponse.json(ExpenseListSchema.parse({ items: listExpenses(getDb(), query.data) }));
  }),

  http.post("*/api/v1/expenses", async ({ request }) => {
    const body = parseWith(CreateExpenseInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(createExpense(getDb(), body.data, new Date()), ExpenseSchema, 201);
  }),

  http.patch("*/api/v1/expenses/:id", async ({ request, params }) => {
    const body = parseWith(UpdateExpenseInputSchema, await readJson(request));
    if (!body.ok) return body.response;
    return respond(
      updateExpense(getDb(), pathParam(params, "id"), body.data, new Date()),
      ExpenseSchema,
    );
  }),

  http.delete("*/api/v1/expenses/:id", ({ params }) =>
    respondNoContent(deleteExpense(getDb(), pathParam(params, "id"), new Date())),
  ),
];
