// 테스트 전용 도구 (프로덕션 코드에서 import하지 않아요). 훅·화면 테스트가 목업 API를 그대로 쓰게 해요.
export { setupMockApi } from "./mock-api";
export { createQueryWrapper } from "./query-wrapper";
