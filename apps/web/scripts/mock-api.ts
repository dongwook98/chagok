// 목업 API 서버 실행기: `pnpm --filter @chagok/web mock` (개발은 `pnpm dev`가 같이 띄워요)
import { createMockServer, handlers } from "../src/shared/mocks";

const port = Number(process.env.MOCK_API_PORT ?? 4000);

createMockServer(handlers).listen(port, () => {
  console.log(`[mock-api] http://localhost:${port}/api/v1`);
});
