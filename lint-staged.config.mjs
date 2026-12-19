// 커밋 전 빠른 검사 (pnpm check). 스테이징된 파일만 봐요.
// 순서: prettier(지원하는 모든 파일) → eslint --fix → 관련 테스트.
// 타입 검사는 바뀐 파일만으로 의미가 없어서 전체 검사(pnpm verify, CI)에서 해요.
import path from "node:path";

const q = (files) => files.map((f) => JSON.stringify(f)).join(" ");
const CODE = /\.(ts|tsx|mjs|mts)$/;
const rel = (file) => path.relative(process.cwd(), file).split(path.sep).join("/");

const PACKAGES = [
  { dir: "apps/web/", filter: "@chagok/web" },
  { dir: "apps/api/", filter: "@chagok/api" },
  { dir: "packages/contracts/", filter: "@chagok/contracts" },
  { dir: "packages/domain/", filter: "@chagok/domain" },
];

export default {
  "*": (files) => {
    const commands = [`prettier --write --ignore-unknown ${q(files)}`];
    for (const { dir, filter } of PACKAGES) {
      const code = files.filter((f) => rel(f).startsWith(dir) && CODE.test(f));
      if (code.length === 0) continue;
      commands.push(
        `pnpm --filter ${filter} exec eslint --fix --max-warnings=0 ${q(code)}`,
        `pnpm --filter ${filter} exec vitest related --run --passWithNoTests ${q(code)}`,
      );
    }
    return commands;
  },
};
