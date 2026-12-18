import path from "node:path";
import { fileURLToPath } from "node:url";

import js from "@eslint/js";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import tseslint from "typescript-eslint";

/**
 * 도메인 폴더 import 규칙 (eslint-plugin-boundaries)
 *
 * import 경로를 실제 파일로 해석해서 판정하므로 `@/…`·`./…`·`../…`·`./../..` 같은 표기 차이와 상관없이 같게 적용돼요.
 * - app → domains, shared / domains → shared / shared → shared
 * - 다른 도메인은 허용 목록(DOMAIN_EDGES)에 있는 방향으로만, 그것도 `index.ts`(공개 API)로만
 * - shared 세그먼트(ui·lib·…)도 `index.ts`로만. 같은 도메인·세그먼트 안에서는 어느 파일이든 가능
 * - app 라우트의 `_components`는 같은 라우트에서만 (개발 전용 /design)
 * - 도메인끼리 순환 import 금지 (import/no-cycle) — 허용 목록 검사의 보조 안전망이에요
 * 의존 목록을 바꾸면 docs/architecture/ARCHITECTURE.md 3.3과 AGENTS.md도 같이 고쳐요.
 */
const DOMAIN_EDGES = {
  dashboard: ["sales", "expenses", "inventory", "closing", "activity"],
  "app-shell": ["sales", "expenses", "inventory", "store"],
  sales: ["closing"],
  expenses: ["closing"],
  store: ["expenses"],
};

const here = path.dirname(fileURLToPath(import.meta.url));

const ENTRY_MESSAGE =
  "다른 도메인·shared는 공개 API(index.ts)로만 가져와요. 예) '@/domains/sales/components/X' 대신 '@/domains/sales', '@/shared/ui/Button' 대신 '@/shared/ui'. 같은 도메인 안에서는 상대 경로로 어느 파일이든 가져올 수 있어요.";

// 뒤에 오는 정책이 앞의 정책을 덮어써요 (마지막으로 맞는 정책이 결정)
const boundariesPolicies = [
  {
    from: { element: { types: ["app", "app-route", "app-private"] } },
    allow: { to: { element: { types: ["domain", "shared"] } } },
  },
  { from: { element: { type: "domain" } }, allow: { to: { element: { type: "shared" } } } },
  { from: { element: { type: "shared" } }, allow: { to: { element: { type: "shared" } } } },
  ...Object.entries(DOMAIN_EDGES).map(([from, tos]) => ({
    from: { element: { type: "domain", captured: { name: from } } },
    allow: { to: { element: { type: "domain", captured: { name: tos } } } },
  })),
  {
    from: { element: { type: "app-route" } },
    allow: {
      to: {
        element: { type: "app-private", captured: { route: "{{ from.element.captured.route }}" } },
      },
    },
  },
  {
    disallow: {
      to: {
        element: { types: ["domain", "shared"], fileInternalPath: ["!(index).{ts,tsx}", "*/**"] },
      },
    },
    message: ENTRY_MESSAGE,
  },
];

const domainRules = [
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      "import/resolver": {
        typescript: { project: path.join(here, "tsconfig.json") },
        node: true,
      },
      "boundaries/root-path": here,
      "boundaries/elements": [
        { type: "app-private", pattern: "src/app/*/_components", capture: ["route"] },
        { type: "app-route", pattern: "src/app/*", capture: ["route"] },
        { type: "app", pattern: "src/app" },
        { type: "domain", pattern: "src/domains/*", capture: ["name"] },
        { type: "shared", pattern: "src/shared/*", capture: ["segment"] },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          message:
            "이 방향의 import는 허용되지 않아요. app → domains → shared 순서로만 가져오고, 도메인끼리는 docs/architecture/ARCHITECTURE.md 3.3의 의존 그래프에 있는 방향만 가능해요. 공통 로직은 shared로, 여러 도메인을 묶는 화면은 dashboard·app-shell로 옮겨요.",
          policies: boundariesPolicies,
        },
      ],
    },
  },
  {
    files: ["src/domains/**/*.{ts,tsx}"],
    rules: { "import/no-cycle": ["error", { ignoreExternal: true }] },
  },
];

/**
 * 코드 컨벤션 규칙 (docs/conventions). 문서의 "(lint)" 표시 규칙이 여기서 강제돼요.
 * 같은 설정이 packages/contracts/eslint.config.mjs에도 있어요. 바꿀 때 같이 바꿔요.
 */
const IMPORT_GROUPS = [
  ["^\\u0000"], // 부수 효과 import (CSS 등)
  ["^node:"],
  ["^@?\\w"], // 외부 패키지
  ["^@chagok/"], // 워크스페이스 패키지
  ["^@/app", "^@/domains", "^@/shared"], // app → domains → shared 순서
  ["^\\."], // 상대 경로
];

/** Next.js가 default export를 요구하는 파일 + 설정 파일 */
const DEFAULT_EXPORT_ALLOWED = [
  "src/app/**/{page,layout,loading,error,global-error,not-found,global-not-found,forbidden,unauthorized,template,default,route,manifest,icon,apple-icon,opengraph-image,twitter-image,sitemap,robots}.{ts,tsx}",
  "src/{proxy,middleware,instrumentation,instrumentation-client}.ts",
  "*.config.{js,mjs,cjs,ts,mts}",
];

const conventionRules = {
  files: ["**/*.{ts,tsx,mjs,mts}"],
  plugins: { "simple-import-sort": simpleImportSort },
  rules: {
    "simple-import-sort/imports": ["error", { groups: IMPORT_GROUPS }],
    "simple-import-sort/exports": "error",
    "no-restricted-exports": [
      "error",
      {
        restrictDefaultExports: {
          direct: true,
          named: true,
          defaultFrom: true,
          namedFrom: true,
          namespaceFrom: true,
        },
      },
    ],
    "@typescript-eslint/consistent-type-imports": [
      "error",
      { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    "@typescript-eslint/consistent-type-definitions": ["error", "type"],
    "@typescript-eslint/no-non-null-assertion": "error",
    "no-restricted-syntax": [
      "error",
      {
        selector: "TSEnumDeclaration",
        message:
          "enum 대신 `as const` 배열/객체와 Zod enum을 써요. (docs/conventions/TYPESCRIPT.md)",
      },
    ],
  },
};

const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "public/mockServiceWorker.js", "next-env.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextCoreWebVitals,
  ...nextTypescript,
  { rules: { "@typescript-eslint/no-explicit-any": "error" } },
  conventionRules,
  { files: DEFAULT_EXPORT_ALLOWED, rules: { "no-restricted-exports": "off" } },
  ...domainRules,
];

export default eslintConfig;
