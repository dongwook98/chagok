import type { RequestHandler } from "msw";

// 슬라이스를 만들 때마다 여기에 MSW 핸들러를 추가해요
export const handlers: RequestHandler[] = [];
