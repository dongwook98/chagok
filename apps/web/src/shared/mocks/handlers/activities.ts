import { http } from "msw";

import { ActivitiesQuerySchema, ActivityPageSchema } from "@chagok/contracts";

import { getDb } from "../db";
import { listActivities } from "../operations/activities";
import { parseWith, readQuery, respond } from "./helpers";

/** `GET /activities?limit=&cursor=` (API-SPEC 11). 최신순 커서 페이지, 마지막 페이지는 `nextCursor: null` */
export const activitiesHandlers = [
  http.get("*/api/v1/activities", ({ request }) => {
    const query = parseWith(ActivitiesQuerySchema, readQuery(request));
    if (!query.ok) return query.response;
    return respond(listActivities(getDb(), query.data), ActivityPageSchema);
  }),
];
