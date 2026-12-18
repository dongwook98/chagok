import js from "@eslint/js";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";

/**
 * 도메인 폴더 규칙
 * 1) 방향: app → domains → shared (아래로만 import)
 * 2) 다른 도메인은 공개 API(`@/domains/<x>`)로만. 도메인 안에서는 상대 경로, 도메인 밖으로 나가는 상대 경로는 금지
 * 3) 도메인끼리 순환 import 금지 (import/no-cycle, eslint-config-next가 plugin을 등록해 둬요)
 *    - 순환이 생기면 한쪽을 조합 도메인(dashboard·app-shell)으로 올리거나 공통 코드를 shared로 내려요
 */
const DEEP_IMPORT = {
  group: ["@/domains/*/**"],
  message:
    "다른 도메인 내부를 직접 import하지 마세요. 공개 API인 index.ts를 통해서만 가져와요. 예) '@/domains/sales/components/AddSaleForm' 대신 '@/domains/sales'. 같은 도메인 안에서는 상대 경로를 써요.",
};

const SHARED_PATTERNS = [
  DEEP_IMPORT,
  {
    group: ["@/domains", "@/domains/**", "@/app", "@/app/**", "**/domains/**", "**/app/**"],
    message:
      "shared는 도메인이나 app을 import할 수 없어요. 도메인 지식이 필요하면 값을 props/콜백으로 받거나, 그 코드를 해당 도메인으로 옮겨요.",
  },
];

const DOMAIN_PATTERNS = [
  DEEP_IMPORT,
  {
    group: ["@/app", "@/app/**"],
    message:
      "도메인은 app을 import할 수 없어요. 라우트에서 필요한 값은 props로 내려주고, 공통 로직이면 shared로 옮겨요.",
  },
];

const MAX_DOMAIN_DEPTH = 6;

/** 도메인 폴더 안 `depth`단계 깊이의 파일이 도메인 밖으로 나가는 상대 경로를 막아요. */
function domainDepthRule(depth) {
  const dirs = "*/".repeat(depth - 1);
  return {
    files: [`src/domains/*/${dirs}*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...DOMAIN_PATTERNS,
            {
              regex: `^(\\.\\./){${depth}}`,
              message:
                "상대 경로로 도메인 밖으로 나가지 마세요. 다른 도메인은 공개 API('@/domains/<이름>'), 공통 코드는 '@/shared/...'로 가져와요.",
            },
          ],
        },
      ],
    },
  };
}

const domainRules = [
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: SHARED_PATTERNS }] },
  },
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": ["error", { patterns: [DEEP_IMPORT] }] },
  },
  ...Array.from({ length: MAX_DOMAIN_DEPTH }, (_, i) => domainDepthRule(i + 1)),
  {
    files: ["src/domains/**/*.{ts,tsx}"],
    rules: { "import/no-cycle": ["error", { ignoreExternal: true }] },
  },
];

const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "public/mockServiceWorker.js", "next-env.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextCoreWebVitals,
  ...nextTypescript,
  { rules: { "@typescript-eslint/no-explicit-any": "error" } },
  ...domainRules,
];

export default eslintConfig;
