import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// jsdom 27+는 matchMedia를 구현하고 창 너비를 1024로 봐서 모바일 화면 테스트가 넓은 화면으로 그려져요.
// 예전 jsdom처럼 모든 쿼리를 false로 둬요: 너비는 모바일, prefers-reduced-motion은 꺼짐.
// 다른 결과가 필요한 테스트만 vi.stubGlobal로 바꿔요.
// (http-server.test.ts처럼 node 환경에서는 window가 없어요)
if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

afterEach(() => cleanup());
