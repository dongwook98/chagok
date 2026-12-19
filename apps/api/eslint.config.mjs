import js from "@eslint/js";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import tseslint from "typescript-eslint";

// 컨벤션 규칙은 packages/contracts/eslint.config.mjs와 같아요 (docs/conventions). 바꿀 때 같이 바꿔요.
// 다른 점: Nest는 생성자 타입으로 DI를 해서 `consistent-type-imports`를 꺼요 (타입 import로 바꾸면 주입이 깨져요).
export default tseslint.config(
  { ignores: ["node_modules/**", "dist/**", "src/generated/**", "webpack.config.cjs"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,mjs,mts}"],
    plugins: { "simple-import-sort": simpleImportSort },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "simple-import-sort/imports": [
        "error",
        { groups: [["^\\u0000"], ["^node:"], ["^@?\\w"], ["^@chagok/"], ["^\\."]] },
      ],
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
      "@typescript-eslint/consistent-type-imports": "off",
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
  },
  { files: ["*.config.{js,mjs,cjs,ts,mts}"], rules: { "no-restricted-exports": "off" } },
);
