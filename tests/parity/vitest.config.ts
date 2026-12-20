import { defineConfig } from "vitest/config";
import { BaseSequencer, type TestSpecification } from "vitest/node";

/**
 * 파일을 이름순으로 돌려요. 시나리오 파일이 같은 서버·DB 상태를 이어 쓰기 때문에 순서가 고정돼야 해요
 * (01-reads → 02-errors → 03-writes → 04-edges → 05-demo → 05-rate-limit → 06-signup: 상태를 바꾸지 않는 것부터, 쓰기 흐름은 뒤에).
 */
class ByNameSequencer extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return [...files].sort((a, b) => a.moduleId.localeCompare(b.moduleId));
  }
}

export default defineConfig({
  test: {
    sequence: { sequencer: ByNameSequencer },
    projects: [
      // 서버 없이 도는 순수 함수 테스트 (pnpm test·verify에 포함)
      { test: { name: "unit", include: ["src/**/*.test.ts"] } },
      {
        // 두 서버를 띄워서 비교해요: `pnpm test:parity` (api 빌드와 DB가 필요해서 verify에는 없어요)
        test: {
          name: "parity",
          include: ["scenarios/**/*.parity.test.ts"],
          globalSetup: ["./src/global-setup.ts"],
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 180_000,
        },
      },
    ],
  },
});
