import { handlers } from "./handlers";

/** 개발 모드이고 핸들러가 하나라도 있을 때만 MSW를 켜요 */
export const isMockingEnabled =
  process.env.NODE_ENV === "development" && handlers.length > 0;

export async function enableMocking(): Promise<void> {
  if (!isMockingEnabled) return;
  const { worker } = await import("./browser");
  await worker.start({ onUnhandledRequest: "bypass" });
}

export { handlers };
