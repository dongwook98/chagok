# 002 — 백엔드 (M2: NestJS + Prisma + PostgreSQL)

> 상태: **완료** (2026-12-20). 결정은 아래 "결정" 절.

## 목표

목업 API 서버(MSW 핸들러)가 하던 `/api/v1` 응답을 NestJS + PostgreSQL로 바꿔요. 기준은 [API-SPEC](../../api/API-SPEC.md), [DATA-MODEL](../../architecture/DATA-MODEL.md), [ARCHITECTURE 7·8절](../../architecture/ARCHITECTURE.md#7-api-m2)이에요.

- 성공 기준: web의 `API_ORIGIN`만 NestJS로 바꿔도 8개 화면이 그대로 동작해요 (UI 코드 변경 없음).
- 인증은 진짜로 해요: 이메일 + 비밀번호(argon2), `httpOnly` 세션 쿠키.
- 목업 서버는 지우지 않아요. web 컴포넌트·훅 테스트와 스크린샷 시나리오(`/__mock/scenario`)에 계속 써요.

## 환경

| 항목        | 결정                                                                                                                                                                             |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node        | **26 LTS**. 관리자 권한 없이 쓰도록 루트 `package.json` `devEngines.runtime`(`onFail: download`)으로 pnpm이 받아요. CI는 `.nvmrc`. 20.10 때문에 고정한 버전들은 0단계에서 풀어요 |
| DB          | **PostgreSQL 17**을 `docker compose`로. 로컬은 WSL2 Ubuntu 안 Docker Engine(Windows에서 `localhost:5432`), CI는 Actions `services: postgres`(같은 이미지)                        |
| ORM         | **Prisma 7** (driver adapter `@prisma/adapter-pg`)                                                                                                                               |
| 브랜치 보호 | api의 typecheck·lint·test가 `pnpm verify`에 들어가요. DB가 필요한 e2e도 CI에서 돌아요                                                                                            |

나중에 Docker Desktop이나 Node 설치 파일로 바꿔도 구성은 그대로 동작해요.

## 진행 순서

각 단계는 이슈 → 브랜치 → PR → `/code-review` → 사용자 승인 후 머지예요. 3단계(인증) 뒤로는 001처럼 슬라이스별 병렬 스레드가 가능해요.

- [x] 0. 업그레이드: Node 26 LTS(`devEngines`·`.nvmrc`), 20.10 때문에 고정한 의존성 풀기(tailwindcss, eslint, vitest, jsdom, prettier-plugin-tailwindcss, msw 서비스 워커는 `msw init`으로), 전체 `pnpm verify:full`·화면 확인
- [x] 0.5. DB 개발 환경: WSL Docker Engine 설치, 루트 `docker-compose.yml`(postgres:17, 볼륨, 헬스체크), `pnpm db:up`/`db:down`, CONTRIBUTING에 준비 방법
- [x] 1. 규칙 패키지: 목업의 순수 규칙(`shared/mocks/operations/*`, `aggregate.ts`, `seed.ts`)을 `packages/domain`(`@chagok/domain`, contracts만 의존)으로 옮기고 목업이 그걸 쓰게 해요. 동작 변화 없음(기존 web 테스트 그대로 통과). ARCHITECTURE 2절·AGENTS.md 모노레포 지도 갱신
- [x] 2. 하네스: `apps/api` 패키지, Nest 부트스트랩, Prisma 스키마 전체 + 첫 마이그레이션, Zod 검증 파이프, 오류 envelope 필터, `pnpm dev:api`, `pnpm verify`·CI에 api 포함, e2e 테스트 틀
- [x] 3. 인증 + 매장: `POST /auth/signup·login·logout`, `GET /auth/me`, `GET·PATCH /store`, 세션 가드(현재 사용자의 매장으로 범위 제한). 가입 때 기본 카테고리 6개 생성
- [x] 4. 매출·지출·카테고리 (API-SPEC 6~8절, `DAY_CLOSED`·카테고리 중복·마지막 보관 규칙)
- [x] 5. 재고 (9절, `INSUFFICIENT_STOCK`, 조정 기록)
- [x] 6. 마감 (10절, 스냅샷 저장·다시 열기)
- [x] 7. 대시보드·운영 기록 (5·11절, activities 커서 페이지네이션)
- [x] 8. 전환: web을 NestJS에 붙여 8개 화면 수동 확인(390·1280), 실제 로그인 흐름 확인, 개발 시드 스크립트, 문서(ARCHITECTURE·API-SPEC·AGENTS.md) 갱신. `pnpm dev:full`(api + web, `API_ORIGIN`·`AUTH_REQUIRE_SESSION=1`만 바꿈, UI 코드 변경 없음), `pnpm db:seed`(데모 계정), 목업에 `GET /activities` 추가

## 슬라이스 완료 기준

- [x] 엔드포인트마다 e2e: 정상 · 검증 오류 · 인증 없음(401) · 도메인 오류
- [x] 응답을 contracts 스키마로 `parse`해서 통과 (테스트에서)
- [x] 다른 매장 데이터에 접근하면 `NOT_FOUND` (범위 제한 테스트)
- [x] 목업 서버와 같은 요청에 같은 모양·같은 오류 코드 (아래 "동등성 테스트", `pnpm test:parity`)
- [x] `pnpm verify` + CI 통과

## 설계 메모 (초안)

| 항목      | 초안                                                                                                                                                                 |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 구조      | Nest 모듈 = ARCHITECTURE 7절 표 (`auth` `store` `sales` `expenses` `expense-categories` `inventory` `closings` `dashboard` `activities`) + `prisma`                  |
| 검증      | `ZodValidationPipe(schema)`에 contracts 입력 스키마를 그대로. 실패는 `VALIDATION_ERROR` + `details[{ path, message }]`                                               |
| 오류      | 도메인 예외(`DomainError(code)`) → 전역 필터가 `{ error: { code, message, details? } }`로. 알 수 없는 예외는 `INTERNAL`, 스택은 로그에만                             |
| 금액      | 최대 9,999,999,999라 int4를 넘어요 → Prisma `BigInt`, 응답에서 `number`로 (2^53 안이라 안전)                                                                         |
| 수량      | `Decimal(10,2)` → 응답에서 `number`                                                                                                                                  |
| 영업일    | `@db.Date` 컬럼, 문자열 `YYYY-MM-DD`로 주고받음. "오늘"은 서버가 KST로 계산                                                                                          |
| ID        | `cuid()` (DATA-MODEL의 "M2에서 확정" 항목)                                                                                                                           |
| 세션      | `Session` 테이블(id = 무작위 토큰의 해시, userId, expiresAt). 쿠키 `chagok_session`, 30일, 슬라이딩 갱신. DATA-MODEL에 엔티티 추가                                   |
| 비밀번호  | `node:crypto` scrypt (의존성 없음, `scrypt$N$r$p$salt$hash`)                                                                                                         |
| 집계      | 대시보드는 필요한 행을 범위 조회로 읽어 목업과 같은 `buildDashboard`로 계산, 마감 미리보기는 SQL `sum` 합계를 domain 함수에 넘김. 저장하지 않음 (마감 스냅샷만 저장) |
| 운영 기록 | 변경과 같은 트랜잭션에서 `Activity` 추가 (append-only)                                                                                                               |
| 빌드      | **webpack + SWC** (`nest build`·`nest start --watch`), 테스트는 vitest + `unplugin-swc`. 아래 "빌드 도구 결정" 참고                                                  |
| 테스트    | vitest + supertest, 테스트마다 트랜잭션 롤백 또는 스키마 초기화. 로컬은 compose의 Postgres(테스트 전용 DB `chagok_test`), CI는 서비스 컨테이너                       |

### 빌드 도구 결정 (2단계)

- 제약: `@chagok/contracts`·`domain`은 TS 소스를 그대로 export하고(패키징 변경 없음), Nest DI는 데코레이터 메타데이터(`emitDecoratorMetadata`)가 필요해요.
- esbuild·tsx는 메타데이터를 만들지 못해서 제외. `tsc`/`nest build`(tsc)는 출력에 `@chagok/*`의 `.ts`가 남고, Node 26도 `node_modules` 안 `.ts`는 실행하지 않아서 제외.
- 선택: **webpack + `swc-loader`**(Nest CLI의 webpack 모드). SWC가 메타데이터를 만들고, `@chagok/*`만 번들하며 나머지 `node_modules`는 외부로 둬요(`webpack-node-externals`). `nest start --watch`가 같은 설정으로 다시 빌드·재시작해요. 테스트는 vitest + `unplugin-swc`로 같은 SWC 설정을 써요.
- 확인: `build` 산출물(`dist/main.js`)을 `node`로 띄워 `GET /api/v1/health` 200, `dev` 재빌드 동작.
- Prisma 클라이언트는 새 `prisma-client` generator(`moduleFormat = "cjs"`, `src/generated/prisma`, git 제외)이고 `dev`·`build`·`typecheck`·`test` 스크립트가 먼저 `prisma generate`를 돌려요.
- 테스트는 vitest 프로젝트 둘: `unit`(DB 없이)과 `e2e`(`test/*.e2e.test.ts`, global setup이 테스트 DB에 `migrate deploy`). CI는 `services: postgres`에 `chagok_test` 하나만 만들어 두 주소를 같게 둬요.

### 동등성 테스트

목업 서버와 NestJS가 같은 명세를 구현하므로, 같은 요청 시나리오(가입 → 매출 추가 → 마감 → 마감된 날 수정 시도 → …)를 두 서버에 보내 응답 모양과 오류 코드를 비교해요. 목업이 화면 테스트의 기준으로 남는 동안 둘이 어긋나지 않게 해 줘요.

구현: `tests/parity`(`@chagok/parity-tests`, [README](../../../tests/parity/README.md)). 두 서버를 밖에서 HTTP로 비교하는 블랙박스 테스트이고, `pnpm test:parity`(또는 `verify:full`·CI)가 목업과 빌드된 api를 띄워서 조회·쓰기 뒤 조회·오류 시나리오를 같은 순서로 보내요. 의도된 차이는 `tests/parity/src/allowlist.ts`에 이유와 함께만 남겨요.

## 결정 (2026-12-19, 사용자)

| 질문             | 결정                                         | 이유                                                                                                                                                                                                         |
| ---------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 도메인 규칙 공유 | `packages/domain`으로 옮겨 목업·api 공유     | 규칙이 한 곳이라 어긋나지 않아요. 금액 정확성이 속도보다 중요해서 집계도 같은 함수를 써요(사용자 결정, 12/20). 매장 하나·약 60일치라 충분히 빠르고, 느려지면 그 부분만 SQL로 바꾸고 동등성 테스트로 확인해요 |
| 로컬 DB          | WSL2 Docker + `docker compose` PostgreSQL 17 | 표준 방식, CI와 같은 이미지. (처음엔 Node 20.10·Docker 없음 제약으로 `embedded-postgres`였는데, 사용자가 업그레이드·설치를 허용해서 바꿨어요)                                                                |
| Node             | 26 LTS (`devEngines`로 pnpm이 받음)          | 관리자 권한 없이 최신 LTS. Prisma 7과 고정해 둔 의존성 최신화 가능                                                                                                                                           |
| 목업 서버        | 유지                                         | web 화면 테스트·스크린샷 시나리오(빈·에러 상태)에 계속 써요                                                                                                                                                  |
| 배포             | 이번 단계에서 빼요                           | ARCHITECTURE 11절대로 M3에서 비용·운영 부담을 비교해 정해요. 로그인·가입 rate limit도 배포 전에 붙여요                                                                                                       |

## Do Not Touch

- `docs/design/DECISIONS.md` — 사용자 승인 없이 수정하지 않아요
- `packages/contracts`는 계속 `zod`만 의존해요. `packages/domain`은 contracts만 의존하고 web·api를 import하지 않아요
- web UI 코드 — 전환은 `API_ORIGIN`으로만. 화면을 고쳐야 하면 명세가 어긋났다는 뜻이라 명세부터 봐요
- 이유 없이 새 의존성을 추가하지 않아요
