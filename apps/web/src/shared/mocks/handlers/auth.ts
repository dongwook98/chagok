import { http, HttpResponse } from "msw";

import { SessionSchema } from "@chagok/contracts";

import { getDb } from "../db";

/** 인증 API (API-SPEC 3). 목업은 항상 로그인된 상태라 로그아웃도 언제나 성공해요 (M1) */
export const authHandlers = [
  http.get("*/api/v1/auth/me", () => {
    const { id, name, businessType } = getDb().store;
    return HttpResponse.json(
      SessionSchema.parse({
        user: { id: "u_1", email: "owner@example.com" },
        store: { id, name, businessType },
      }),
    );
  }),

  http.post("*/api/v1/auth/logout", () => new HttpResponse(null, { status: 204 })),
];
