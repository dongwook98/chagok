import js from "@eslint/js";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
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

const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "public/mockServiceWorker.js", "next-env.d.ts"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextCoreWebVitals,
  ...nextTypescript,
  { rules: { "@typescript-eslint/no-explicit-any": "error" } },
  ...LAYERS.map(layerRule),
];

export default eslintConfig;
