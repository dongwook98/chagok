# 차곡 (chagok)

소상공인(1인 카페·디저트·베이커리·소규모 음식점)을 위한 무료 매장 운영 관리 웹앱. 오늘 매출·지출을 입력하면 대시보드에 바로 반영돼요.

## 명령어

- 검증: `pnpm verify` (format:check + typecheck + lint + test, 전체 워크스페이스), 빌드·동등성 테스트까지 `pnpm verify:full`, 커밋 전 빠른 검사 `pnpm check`
- 목업 ↔ 실제 api 동등성 테스트: `pnpm test:parity` (api 빌드 `pnpm --filter @chagok/api build`와 DB `pnpm db:up`이 먼저 필요해서 `pnpm verify`에는 없고 `verify:full`·CI에서 돌아요. [tests/parity/README.md](tests/parity/README.md))
- 포맷: `pnpm format` (Prettier로 전체 정리), 확인만 `pnpm format:check`
- 개발 서버: `pnpm dev` (Next http://localhost:3000 + 목업 API http://localhost:4000, 같이 떠요), api만 `pnpm dev:api` (http://localhost:4001/api/v1, DB 필요), **실제 api에 붙여서 `pnpm dev:full`** (api 4001 + web 3000, 목업 없음, DB 필요)
- 개발 데이터: `pnpm db:seed` (데모 계정 `demo@chagok.app`과 약 30일치 카페 데이터를 개발 DB에 넣어요. 다시 실행하면 새로 만들어요. 비밀번호는 [apps/api/README.md](apps/api/README.md))
- 빌드: `pnpm --filter @chagok/web build`, `pnpm --filter @chagok/api build`
- DB(PostgreSQL 17, Docker): `pnpm db:up` / `pnpm db:down` / `pnpm db:reset`. 접속 정보는 `.env.example`

## 모노레포 지도

- `apps/web` — Next.js(App Router) + TypeScript + Tailwind. 도메인 폴더 구조 (`src/app, domains, shared`)
- `apps/api` — NestJS 11 + Prisma 7 + PostgreSQL. API-SPEC의 업무 엔드포인트를 전부 구현했어요 (인증·매장·매출·지출·카테고리·월 고정비·재고·마감·대시보드·운영 기록, [002 계획](docs/exec-plans/completed/002-backend.md) 완료). 실행·테스트·시드는 [apps/api/README.md](apps/api/README.md). 테스트에 DB가 필요해서 `pnpm db:up` 먼저
- `packages/contracts` — 공유 Zod 스키마와 타입 (`@chagok/contracts`, 소스 직접 import)
- `packages/domain` — 저장소와 무관한 비즈니스 규칙·집계·시드·날짜/금액 함수 (`@chagok/domain`, contracts만 의존). 목업 서버와 api가 같이 써요
- `tests/parity` — 목업 서버와 실제 api를 같은 요청 시나리오로 비교하는 동등성 테스트 (`@chagok/parity-tests`, 두 서버를 HTTP로만 비교해서 web·api 코드를 import하지 않아요)
- `docs/design/` — 제품·디자인 결정, `docs/exec-plans/` — 실행 계획 (진행 중 `active/`, 끝난 것 `completed/`)

## 폴더 구조와 import 규칙

```
apps/web/src/
  app/       라우트만 (얇게). providers·layout·globals.css도 여기
  domains/   auth · store · sales · expenses · inventory · closing · activity
             dashboard · app-shell (다른 도메인을 조합하는 화면)
  shared/    ui · lib · api · config · mocks (도메인 지식 없음)
```

- 도메인 안에는 필요한 세그먼트만 둬요: `components/` `hooks/` `api/`(queryOptions·mutation 훅) `model/`(zustand·순수 함수), 그리고 공개 API `index.ts`. 빈 폴더는 만들지 않아요.
- 경로 별칭 `@/*` → `apps/web/src/*`. ESLint(`apps/web/eslint.config.mjs`, eslint-plugin-boundaries)가 import 경로를 실제 파일로 해석해서 판정해요. `@/…`, `./…`, `../…`, `./../..` 어떤 표기든 결과가 같아요.

1. **방향은 `app` → `domains` → `shared`.** `shared`는 `domains`·`app`을, `domains`는 `app`을 import하지 않아요.
2. **공개 API(`index.ts`)로만.** 다른 도메인(`@/domains/sales`)과 shared 세그먼트(`@/shared/ui`, `@/shared/lib` …)는 `index.ts`로만 가져와요. `@/domains/sales/components/X`, `@/shared/ui/Button`은 안 돼요. 같은 도메인·같은 shared 세그먼트 안에서는 상대 경로로 어느 파일이든 가져와도 돼요.
3. **도메인끼리는 허용된 방향만.** 아래 표에 없는 도메인 간 import는 에러예요. 새 의존이 필요하면 표와 ARCHITECTURE.md 3.3을 먼저 고쳐요. `import/no-cycle`이 순환을 한 번 더 막아요.

   | 도메인                                        | import 가능한 다른 도메인                                |
   | --------------------------------------------- | -------------------------------------------------------- |
   | `dashboard`                                   | sales, expenses, inventory, closing, activity, app-shell |
   | `app-shell`                                   | sales, expenses, inventory, store                        |
   | `sales`                                       | closing                                                  |
   | `expenses`                                    | closing                                                  |
   | `store`                                       | expenses                                                 |
   | `auth` · `inventory` · `closing` · `activity` | 없음                                                     |

4. **`app/` 라우트는 `@/domains/<x>`(공개 API)와 `@/shared/<세그먼트>`만** 가져와 화면 컴포넌트 하나를 그려요. 도메인 내부로 가는 상대 경로(`../../domains/sales/components/X`)도 막혀요. 예외는 하나예요. 개발 전용 `/design` 라우트처럼 `app/<라우트>/_components`(Next 비공개 폴더)는 **그 라우트의 파일에서만** 상대 경로로 가져와요.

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
| CI        | PR마다 (GitHub Actions)          | `pnpm verify:full` | verify + 빌드 + 동등성 테스트 (`pnpm test:parity`)            |

- hook을 건너뛰지 않아요 (`--no-verify`, `SKIP_SIMPLE_GIT_HOOKS` 금지).
- **CI가 통과하지 않은 PR은 머지하지 않아요.** `main`은 브랜치 보호가 켜져 있어서 `verify + build` 체크가 통과해야 머지돼요(관리자 포함). force push·브랜치 삭제도 막혀 있어요.

## 리뷰와 머지

**사용자는 이슈만 검토해요.** 이슈를 만들면 멈추고 승인을 기다려요. 승인된 이슈는 구현부터 머지까지 에이전트가 이어서 끝내요 (PR마다 따로 묻지 않아요). 사용자가 직접 지시한 작업은 그 지시가 승인이에요.

1. PR을 올리고 CI 통과를 확인해요.
2. 구현한 에이전트와 별개로 `/code-review`를 돌려요. 리뷰어에게는 변경분만 주고 구현자의 결론은 주지 않아요. 강도: 문서 low, 일반 기능 medium, 큰 슬라이스 high.
3. 결과를 PR 코멘트로 남기고, 중요한 지적(버그·규칙 위반)은 고친 뒤 CI를 다시 통과시켜요.
4. UI가 바뀐 PR은 모바일(390px)·데스크탑(1280px) 스크린샷과 로딩·빈·에러 상태 화면을 PR에 붙여요.
5. CI가 통과하고 중요한 지적이 남아 있지 않으면 에이전트가 머지하고 결과를 알려요.
6. 이슈에 적힌 범위나 결정이 바뀌면 멈추고, 이슈를 고쳐서 다시 검토받아요.

자세한 작업 흐름: [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)

## 문서

- 코드 컨벤션: [docs/conventions/README.md](docs/conventions/README.md) — 주제별 결정 규칙(구조·컴포넌트·상태·훅·타입·Query·렌더링·라이브러리)과 도메인 정확성·함정·입력 UX·체크리스트. 외부 스킬(.claude/skills)과 다른 점은 README가 우선
- 제품·디자인 결정(기준 문서): [docs/design/DECISIONS.md](docs/design/DECISIONS.md)
- 디자인 시스템: [docs/design/DESIGN-SYSTEM.md](docs/design/DESIGN-SYSTEM.md) (색·타이포 [COLOR-TYPOGRAPHY](docs/design/COLOR-TYPOGRAPHY.md), [COMPONENT-GUIDE](docs/design/COMPONENT-GUIDE.md), [RESPONSIVE-GUIDE](docs/design/RESPONSIVE-GUIDE.md))
- 브랜드: [docs/design/BRAND-GUIDE.md](docs/design/BRAND-GUIDE.md)
- 실행 계획: [docs/exec-plans/README.md](docs/exec-plans/README.md) (진행 중: [003 배포](docs/exec-plans/active/003-deploy.md), 대기: [004 차별화](docs/exec-plans/active/004-insights.md). 끝난 것: 001 MVP, 002 백엔드)
- 제품 요구사항: [docs/product/PRD.md](docs/product/PRD.md)
- 아키텍처: [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- 데이터 모델: [docs/architecture/DATA-MODEL.md](docs/architecture/DATA-MODEL.md)
- API 명세: [docs/api/API-SPEC.md](docs/api/API-SPEC.md)
- 화면 설계서: [docs/screens/README.md](docs/screens/README.md)
- 사용자 흐름: [docs/USER-FLOWS.md](docs/USER-FLOWS.md)
- 문구 가이드: [docs/UX-WRITING.md](docs/UX-WRITING.md)
- 용어집: [docs/GLOSSARY.md](docs/GLOSSARY.md)
