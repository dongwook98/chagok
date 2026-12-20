import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

/** 전역 `AuthGuard`를 건너뛰는 공개 엔드포인트 표시 (signup·login·demo·logout·health) */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
