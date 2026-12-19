import { z } from "zod";

import { StoreSchema } from "./store.contract";

/** `GET /auth/me` 응답 (API-SPEC 3). 로그인한 사용자와 그 매장의 요약 */
export const SessionSchema = z.object({
  user: z.object({ id: z.string().min(1), email: z.string().min(1) }),
  store: StoreSchema.pick({ id: true, name: true, businessType: true }),
});
export type Session = z.infer<typeof SessionSchema>;
