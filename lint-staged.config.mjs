// 커밋 전 빠른 검사 (pnpm check). 스테이징된 파일만 봐요.
// 타입 검사는 바뀐 파일만으로 의미가 없어서 전체 검사(pnpm verify, CI)에서 해요.
const q = (files) => files.map((f) => JSON.stringify(f)).join(" ");

const forPackage = (filter) => (files) => [
  `pnpm --filter ${filter} exec eslint --fix --max-warnings=0 ${q(files)}`,
  `pnpm --filter ${filter} exec vitest related --run --passWithNoTests ${q(files)}`,
];

export default {
  "apps/web/**/*.{ts,tsx,mjs}": forPackage("@chagok/web"),
  "packages/contracts/**/*.{ts,mjs}": forPackage("@chagok/contracts"),
};
