import js from "@eslint/js";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import tseslint from "typescript-eslint";

/**
 * FSD 레이어 규칙: app → widgets → features → entities → shared (위에서 아래로만 import)
 * 다른 슬라이스는 반드시 그 슬라이스의 index.ts(공개 API)를 통해서만 가져와요.
 */
const LAYERS = ["app", "widgets", "features", "entities", "shared"];
const ALLOWED = {
  shared: [],
  entities: ["shared"],
  features: ["entities", "shared"],
  widgets: ["features", "entities", "shared"],
  app: ["widgets", "features", "entities", "shared"],
};

const list = (names) => names.join(", ") || "없음";

function layerRule(layer) {
  const allowed = ALLOWED[layer];
  const forbidden = LAYERS.filter((l) => l !== layer && !allowed.includes(l));
  const hint = allowed.length
    ? `'${layer}' 레이어는 ${list(allowed)} 레이어만 import할 수 있어요.`
    : `'${layer}' 레이어는 다른 레이어를 import할 수 없어요 (같은 레이어 안에서는 상대 경로).`;

  const patterns = forbidden.map((l) => ({
    group: [`@/${l}`, `@/${l}/**`, `**/${l}/**`],
    message: `${hint} 상위 레이어를 가져오면 안 돼요. 값이 필요하면 위에서 props/콜백으로 내려주거나, 공통 로직이면 더 아래 레이어로 옮겨요.`,
  }));

  // 슬라이스 deep import 금지 (shared는 세그먼트 단위)
  patterns.push({
    group: ["@/widgets/*/*", "@/features/*/*", "@/entities/*/*", "@/shared/*/*"],
    message:
      "다른 슬라이스(세그먼트) 내부를 직접 import하지 마세요. 공개 API인 index.ts를 통해서만 가져와요. 예) '@/features/sales-form/ui/Form' 대신 '@/features/sales-form'. 같은 슬라이스 안에서는 상대 경로를 써요.",
  });

  return {
    files: [`src/${layer}/**/*.{ts,tsx}`],
    rules: { "no-restricted-imports": ["error", { patterns }] },
  };
}

/**
 * 코드 컨벤션 규칙 (docs/conventions). 문서의 "(lint)" 표시 규칙이 여기서 강제돼요.
 * 같은 설정이 packages/contracts/eslint.config.mjs에도 있어요. 바꿀 때 같이 바꿔요.
 */
const IMPORT_GROUPS = [
  ["^\\u0000"], // 부수 효과 import (CSS 등)
  ["^node:"],
  ["^@?\\w"], // 외부 패키지
  ["^@chagok/"], // 워크스페이스 패키지
  ["^@/app", "^@/widgets", "^@/features", "^@/entities", "^@/shared"], // 레이어 순서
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
  ...LAYERS.map(layerRule),
];

export default eslintConfig;
