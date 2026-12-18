# 코드 컨벤션

사람과 에이전트가 같은 모양의 코드를 쓰기 위한 규칙이에요. 화면·제품 결정은 [docs/design](../design/DECISIONS.md)이 기준이고, 여기는 **코드를 어떻게 쓰는지**만 다뤄요.

## 원칙

- **도구로 강제할 수 있는 건 도구로 강제해요.** 문서는 도구가 못 잡는 "왜"와 "어떻게"를 적어요.
- 규칙마다 강제 수단을 표시해요.
  - **(lint)** — ESLint가 잡아요 (`pnpm lint`, 커밋 전 `pnpm check`)
  - **(format)** — Prettier가 고쳐요 (`pnpm format`, CI는 `pnpm format:check`)
  - **(ts)** — `tsc`가 잡아요 (`pnpm typecheck`)
  - 표시가 없으면 **리뷰**에서 확인해요 (`/code-review`).
- 규칙은 짧게, 예외는 문서에 적어요. 예외가 늘어나면 규칙을 바꿔요.

## 문서 목록

| 문서                           | 다루는 것                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| [COMPONENTS.md](COMPONENTS.md) | 파일·폴더 이름, 컴포넌트 작성법, 상태 처리, 접근성, 스타일                                  |
| [TYPESCRIPT.md](TYPESCRIPT.md) | 타입 규칙, `any`·`as`·`enum`, contracts 타입, 네이밍                                        |
| [NEXTJS.md](NEXTJS.md)         | App Router 구조, 서버/클라이언트 경계, 데이터 패칭, 환경변수                                |
| [LIBRARIES.md](LIBRARIES.md)   | TanStack Query, Zustand, React Hook Form, Zod, MSW, Tailwind·shadcn, Lucide, Recharts, 날짜 |
| [TESTING.md](TESTING.md)       | Vitest·RTL, 무엇을 테스트하고 무엇을 안 하는지                                              |
| [BACKEND.md](BACKEND.md)       | M2 NestJS·Prisma 뼈대 (세부는 M2 시작 시 확정)                                              |

## 우선순위

1. [AGENTS.md](../../AGENTS.md) 불변 규칙
2. 이 `docs/conventions/`
3. 파일 하나 안의 기존 스타일 (위와 충돌하지 않을 때만)

충돌하면 위가 이겨요. 제품·디자인 결정은 [DECISIONS.md](../design/DECISIONS.md)가 우선해요.

## 도구 설정 위치

| 도구         | 설정                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Prettier     | `.prettierrc.json`, `.prettierignore` (루트). 줄 너비 100, 큰따옴표, 세미콜론, trailing comma `all`, `prettier-plugin-tailwindcss`로 클래스 정렬 |
| ESLint       | `apps/web/eslint.config.mjs`, `packages/contracts/eslint.config.mjs` (컨벤션 규칙 블록은 두 파일에서 같게 유지)                                  |
| TypeScript   | `tsconfig.base.json` (strict)                                                                                                                    |
| 커밋 전 검사 | `lint-staged.config.mjs`: prettier → eslint --fix → 관련 테스트                                                                                  |

## 규칙 바꾸기

- 규칙을 바꾸려면 **PR로** 해요. 문서와 도구 설정(ESLint·Prettier)을 **같은 PR에서** 같이 바꿔요.
- 새 규칙은 먼저 도구로 강제할 수 있는지 봐요. 가능하면 설정을 넣고, 기존 코드가 통과하도록 같은 PR에서 고쳐요.
- 규칙이 불편하면 코드에서 `eslint-disable`로 우회하지 말고 PR에서 규칙 자체를 논의해요. 불가피하게 끌 때는 이유를 한 줄 주석으로 남겨요.
