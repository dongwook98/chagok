// 커밋 전 빠른 검사 (pnpm check). 스테이징된 파일만 봐요.
// 순서: prettier(지원하는 모든 파일) → eslint --fix → 관련 테스트.
// api는 DB가 필요한 e2e를 빼고 unit 프로젝트만 돌려요 (e2e는 pnpm verify·CI에서).
// 타입 검사는 바뀐 파일만으로 의미가 없어서 전체 검사(pnpm verify, CI)에서 해요.
import path from "node:path";

const q = (files) => files.map((f) => JSON.stringify(f)).join(" ");
const CODE = /\.(ts|tsx|mjs|mts)$/;
const rel = (file) => path.relative(process.cwd(), file).split(path.sep).join("/");

const PACKAGES = [
  { dir: "apps/web/", filter: "@chagok/web" },
  { dir: "apps/api/", filter: "@chagok/api", vitestArgs: "--project unit" },
  { dir: "packages/contracts/", filter: "@chagok/contracts" },
  { dir: "packages/domain/", filter: "@chagok/domain" },
  // 동등성 테스트는 서버·DB가 필요해서 순수 함수(unit)만 돌려요 (전체는 pnpm test:parity)
  { dir: "tests/parity/", filter: "@chagok/parity-tests", vitestArgs: "--project unit" },
];

export default {
  "*": (files) => {
    const commands = [`prettier --write --ignore-unknown ${q(files)}`];
    for (const { dir, filter, vitestArgs = "" } of PACKAGES) {
      const code = files.filter((f) => rel(f).startsWith(dir) && CODE.test(f));
      if (code.length === 0) continue;
      commands.push(
        `pnpm --filter ${filter} exec eslint --fix --max-warnings=0 ${q(code)}`,
        `pnpm --filter ${filter} exec vitest related --run --passWithNoTests ${vitestArgs} ${q(code)}`,
      );
    }
    return commands;
  },
};
