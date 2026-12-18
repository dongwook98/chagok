# 차곡 (chagok)

소상공인(1인 카페·디저트·베이커리·소규모 음식점)을 위한 무료 매장 운영 관리 웹앱. 오늘 매출·지출을 입력하면 대시보드에 바로 반영돼요.

## 명령어

- 검증: `pnpm verify` (format:check + typecheck + lint + test, 전체 워크스페이스), 빌드까지 `pnpm verify:full`, 커밋 전 빠른 검사 `pnpm check`
- 포맷: `pnpm format` (Prettier로 전체 정리), 확인만 `pnpm format:check`
- 개발 서버: `pnpm dev` (http://localhost:3000)
- 빌드: `pnpm --filter @chagok/web build`

## 모노레포 지도

- `apps/web` — Next.js(App Router) + TypeScript + Tailwind. FSD 구조 (`src/app, widgets, features, entities, shared`)
- `apps/api` — 자리만 있음. NestJS + Prisma + PostgreSQL은 다음 단계 (지금은 건드리지 않음)
- `packages/contracts` — 공유 Zod 스키마와 타입 (`@chagok/contracts`, 소스 직접 import)
- `docs/design/` — 제품·디자인 결정, `docs/exec-plans/` — 실행 계획

## FSD 레이어 import 규칙

위 레이어에서 아래 레이어로만 import해요. ESLint(`apps/web/eslint.config.mjs`)가 강제해요.

| 레이어     | import 가능                         |
| ---------- | ----------------------------------- |
| `app`      | widgets, features, entities, shared |
| `widgets`  | features, entities, shared          |
| `features` | entities, shared                    |
| `entities` | shared                              |
| `shared`   | 없음 (외부 라이브러리만)            |

- 다른 슬라이스는 반드시 `index.ts`(공개 API)로만 가져와요. 예) `@/features/x/ui/Y` 금지 → `@/features/x`
- `app/`은 라우트만 두고 얇게 유지해요. 로직·UI는 아래 레이어에 둬요.
- 경로 별칭 `@/*` → `apps/web/src/*`

## 불변 규칙

- `any` 금지 (`@typescript-eslint/no-explicit-any: error`)
- 단방향 import, 공개 API는 `index.ts`로만
- 파생 상태에 `useEffect`를 쓰지 않아요 (렌더 중 계산 / `useMemo`)
- 서버 데이터는 TanStack Query, UI 상태만 Zustand
- Zod 스키마는 `packages/contracts`에만 둬요 (web·api가 같이 사용)
- 화면 문구는 담백한 해요체 (예: "어제보다 52,000원 더 벌었어요")
- 금액은 `482,000원` 형식, `tabular-nums` 적용
- 아이콘은 Lucide 선 아이콘만 (이모지·일러스트 금지)
- 모바일 우선, 키보드 조작, `focus-visible`, WCAG AA 대비
- 색·간격·radius는 토큰만 사용 (임의 hex 금지)

## 검증 단계

| 단계      | 언제                             | 명령               | 내용                                                          |
| --------- | -------------------------------- | ------------------ | ------------------------------------------------------------- |
| 빠른 검사 | 커밋할 때 자동 (pre-commit hook) | `pnpm check`       | 스테이징된 파일 포맷(Prettier) → lint 자동 수정 → 관련 테스트 |
| 전체 검사 | PR 올리기 전 (로컬)              | `pnpm verify`      | 포맷 검사 + 타입 검사 + lint + 전체 테스트                    |
| CI        | PR마다 (GitHub Actions)          | `pnpm verify:full` | verify + 빌드                                                 |

- hook을 건너뛰지 않아요 (`--no-verify`, `SKIP_SIMPLE_GIT_HOOKS` 금지).
- **CI가 통과하지 않은 PR은 머지하지 않아요.** (비공개 무료 플랜이라 GitHub가 막아 주지 않아요. 규칙으로 지켜요.)

## 리뷰와 머지

1. PR을 올리고 CI 통과를 확인해요.
2. 구현한 에이전트와 별개로 `/code-review`를 돌려요. 리뷰어에게는 변경분만 주고 구현자의 결론은 주지 않아요. 강도: 문서 low, 일반 기능 medium, 큰 슬라이스 high.
3. 결과를 PR 코멘트로 남기고, 중요한 지적(버그·규칙 위반)은 고친 뒤 CI를 다시 통과시켜요.
4. UI가 바뀐 PR은 모바일(390px)·데스크탑(1280px) 스크린샷과 로딩·빈·에러 상태 화면을 PR에 붙여요.
5. 사용자 승인 후 머지해요.

자세한 작업 흐름: [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)

## 문서

- 코드 컨벤션: [docs/conventions/README.md](docs/conventions/README.md) — 도구가 못 잡는 것만: [DOMAIN](docs/conventions/DOMAIN.md)(영업일·금액·수량·마감), [PLACEMENT](docs/conventions/PLACEMENT.md)(어느 레이어에 둘지), [PITFALLS](docs/conventions/PITFALLS.md)(스택 함정), [INPUT-UX](docs/conventions/INPUT-UX.md)(입력 패턴), [AGENT-CHECKLIST](docs/conventions/AGENT-CHECKLIST.md)(자주 하는 실수·PR 셀프 체크). 불변 규칙이 우선
- 제품·디자인 결정(기준 문서): [docs/design/DECISIONS.md](docs/design/DECISIONS.md)
- 디자인 시스템: [docs/design/DESIGN-SYSTEM.md](docs/design/DESIGN-SYSTEM.md) (색·타이포 [COLOR-TYPOGRAPHY](docs/design/COLOR-TYPOGRAPHY.md), [COMPONENT-GUIDE](docs/design/COMPONENT-GUIDE.md), [RESPONSIVE-GUIDE](docs/design/RESPONSIVE-GUIDE.md))
- 브랜드: [docs/design/BRAND-GUIDE.md](docs/design/BRAND-GUIDE.md)
- 현재 실행 계획: [docs/exec-plans/active/001-mvp.md](docs/exec-plans/active/001-mvp.md)
- 제품 요구사항: [docs/product/PRD.md](docs/product/PRD.md)
- 아키텍처: [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- 데이터 모델: [docs/architecture/DATA-MODEL.md](docs/architecture/DATA-MODEL.md)
- API 명세: [docs/api/API-SPEC.md](docs/api/API-SPEC.md)
- 화면 설계서: [docs/screens/README.md](docs/screens/README.md)
- 사용자 흐름: [docs/USER-FLOWS.md](docs/USER-FLOWS.md)
- 문구 가이드: [docs/UX-WRITING.md](docs/UX-WRITING.md)
- 용어집: [docs/GLOSSARY.md](docs/GLOSSARY.md)
