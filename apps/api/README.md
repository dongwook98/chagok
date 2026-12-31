# apps/api

차곡 백엔드예요. NestJS 11(Express) + Prisma 7 + PostgreSQL 17. 요청·응답 모양은 `@chagok/contracts`의 Zod 스키마를 그대로 쓰고(API를 따로 정의하지 않아요), 비즈니스 규칙은 `@chagok/domain`을 불러 써요. 기준 문서는 [API-SPEC](../../docs/api/API-SPEC.md), [DATA-MODEL](../../docs/architecture/DATA-MODEL.md), [ARCHITECTURE 7절](../../docs/architecture/ARCHITECTURE.md#7-api-m2)이에요.

API-SPEC의 업무 엔드포인트를 전부 구현했어요: 인증·매장(`/auth/*`, `/store`), 매출·지출·카테고리·월 고정비, 재고, 마감, 대시보드, 운영 기록(`/activities`)과 `GET /health`. [002 실행 계획](../../docs/exec-plans/completed/002-backend.md)의 마지막 단계(web 전환)까지 끝났어요.

## 실행

처음 한 번:

```bash
pnpm install
pnpm db:up                          # PostgreSQL 17 (Docker). 개발 DB chagok, 테스트 DB chagok_test
cp apps/api/.env.example apps/api/.env
pnpm --filter @chagok/api db:migrate   # 마이그레이션 적용 (+ Prisma 클라이언트 생성)
```

| 하고 싶은 일        | 명령                                                                                        |
| ------------------- | ------------------------------------------------------------------------------------------- |
| 개발 서버 (watch)   | `pnpm dev:api` → http://localhost:4001/api/v1/health (포트는 `.env`의 `API_PORT`)           |
| 빌드 + 실행         | `pnpm --filter @chagok/api build` → `pnpm --filter @chagok/api start` (`node dist/main.js`) |
| 테스트              | `pnpm --filter @chagok/api test` (e2e가 DB를 써서 `pnpm db:up` 먼저)                        |
| 스키마 바꾸기       | `prisma/schema.prisma` 수정 → `pnpm --filter @chagok/api db:migrate -- --name <이름>`       |
| 마이그레이션 적용만 | `pnpm --filter @chagok/api db:deploy`                                                       |
| 개발 데이터 넣기    | `pnpm db:seed` (아래 "개발 시드")                                                           |
| web까지 같이 띄우기 | `pnpm dev:full` (아래 "web에 붙이기")                                                       |

- `dev`·`build`·`typecheck`·`test`는 먼저 `prisma generate`를 돌려요 (`src/generated/prisma`, git에 없어요). 새로 체크아웃해도 그냥 동작해요.
- DB가 꺼져 있으면 테스트가 바로 `먼저 pnpm db:up으로 PostgreSQL을 띄워 주세요`라고 알려줘요.

## 개발 시드와 데모 계정

`pnpm db:seed`(루트 또는 `pnpm --filter @chagok/api db:seed`)가 개발 DB에 데모 계정과 약 30일치 카페 데이터를 넣어요. 목업 서버와 같은 `@chagok/domain`의 `createSeedDb`라서 화면이 목업과 같은 모양이에요 (매출 69건·지출 26건·재고 8품목·마감 27건·운영 기록 134건 안팎, 오늘은 마감 전).

| 항목     | 값                                     |
| -------- | -------------------------------------- |
| 이메일   | `demo@chagok.app`                      |
| 비밀번호 | `chagok1234` (개발 DB 전용)            |
| 매장     | 민지네 카페 (카페, 시작 시재 50,000원) |

- 여러 번 실행해도 안전해요: 데모 계정만 지우고(매장·세션·데이터가 cascade로 같이 지워져요) 다시 만들어요. 다른 계정은 건드리지 않아요. 데모 계정으로 입력한 것도 지워져요.
- `DATABASE_URL`이 가리키는 DB에 넣어요. 테스트 DB(`TEST_DATABASE_URL`)가 아니에요. 운영 DB에는 쓰지 않아요.
- 비밀번호 해시는 api의 `src/auth/password.ts`를 그대로 써요 (`src/seed/demo-seed.ts`). 실행기는 `scripts/seed.ts`(tsx).

## 둘러보기 (`DEMO_ENABLED`)

`DEMO_ENABLED=1`이면 로그인 화면의 "가입 없이 둘러보기"가 `POST /auth/demo`로 읽기 전용 데모 세션을 열어요 (API-SPEC 3). 위 데모 계정(`demo@chagok.app`)을 그대로 써요.

- 켜져 있으면 그 계정의 세션은 쓰기 요청이 모두 `403 DEMO_READ_ONLY`예요 (개발 중에 `pnpm db:seed` 계정으로 입력해 보려면 `DEMO_ENABLED`를 끄세요. **로컬 기본값은 꺼짐**이에요). `docker-compose.prod.yml`의 기본값은 켜짐(`1`)이에요.
- 시작할 때 데모 계정이 없으면 시드로 만들고, 매일 04:30 KST에 **데모 계정만** 지우고 다시 만들어요 (프로세스 안 타이머, 로그 한 줄: `데모 계정을 초기화했어요 …`). 다른 계정과 데이터는 건드리지 않아요.
- `DEMO_RESET_DISABLED=1`이면 매일 초기화 타이머를 켜지 않아요 (시작할 때 계정 보장은 해요). 같은 DB를 쓰는 테스트 서버(parity의 둘러보기 api)용이에요.
- 서비스가 만든 데모 계정의 비밀번호는 아무도 모르는 무작위 값이라 비밀번호 로그인은 안 돼요 (`/auth/demo`로만 들어가요). `pnpm db:seed`(개발)만 문서의 `chagok1234`를 써요.
- 가입(`/auth/signup`)은 `demo@chagok.app`을 켜짐 여부와 상관없이 `CONFLICT`로 거절해요.
- `DEMO_ENABLED`를 끄면 계정은 그대로 남아요 (읽기 전용도 아니고 비밀번호 로그인도 안 돼요). 지우려면 `DELETE FROM "User" WHERE email = 'demo@chagok.app'` (매장·데이터·세션이 cascade로 같이 지워져요).
- api가 여러 개면 프로세스끼리 초기화를 조율하지 않아요. 지금 배포는 api 하나예요.
- 꺼져 있으면 `/auth/demo`는 404고 데모 이메일도 일반 계정처럼 써요.
- 운영 DB의 `demo@chagok.app`은 방문자 데이터라 지표 집계에서 빼요 (DATA-MODEL 3.10.1).

## web에 붙이기

```bash
pnpm db:up && pnpm db:seed   # DB와 데모 데이터
pnpm dev:full                # api(4001) + web(3000). 목업 서버는 안 떠요
```

web에는 `API_ORIGIN=http://localhost:4001`(rewrites·서버 fetch 대상)과 `AUTH_REQUIRE_SESSION=1`만 줘요. 쿠키가 없으면 `/login`이고, 로그인하면 api가 `chagok_session`을 내려줘요(`Set-Cookie`는 Next rewrites를 그대로 지나가요). UI 코드는 그대로예요. `pnpm dev`(목업)는 이전과 같아요.

## 환경 변수 (`apps/api/.env`, 커밋하지 않아요)

| 이름                  | 용도                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`        | 개발 서버가 쓰는 DB                                                                                                                              |
| `TEST_DATABASE_URL`   | e2e 전용 DB. 테스트가 마이그레이션을 적용하고 테이블을 비워요                                                                                    |
| `API_PORT`            | 기본 4001 (목업 API 4000, web 3000과 겹치지 않아요)                                                                                              |
| `DEMO_RESET_DISABLED` | `1`이면 둘러보기의 매일 초기화 타이머를 끔 (위 "둘러보기")                                                                                       |
| `DEMO_ENABLED`        | `1`이면 둘러보기 켜짐 (위 "둘러보기"). 기본 꺼짐                                                                                                 |
| `TRUST_PROXY`         | **web을 거쳐 배포하면 필수**. 믿을 프록시 단계 수(예: `1`), `true`, 또는 express `trust proxy` 값(`loopback`, 서브넷). 아래 "시도 제한과 프록시" |

## 구조

```
src/
  main.ts            부트스트랩 (.env 읽기, 포트)
  app.setup.ts       전역 접두사 /api/v1 + 오류 필터. 서버와 e2e가 같이 써요
  app.module.ts
  auth/              가입·로그인·로그아웃·me, 전역 AuthGuard, @Public, @CurrentAuth, 비밀번호·세션 helper
  store/             GET·PATCH /store
  health/            GET /health
  prisma/            PrismaService (pg 어댑터, 시작 때 연결·종료 때 해제)
  shared/            ZodValidationPipe, DomainError, AllExceptionsFilter, 직렬화 helper,
                     assertDaysOpen(마감일 확인), lockStore(매장 단위 쓰기 직렬화)
  generated/prisma/  Prisma 클라이언트 (자동 생성, git 제외)
prisma/              schema.prisma, migrations/
test/                e2e (*.e2e.test.ts), global-setup(마이그레이션), helpers(앱 생성·테이블 비우기)
```

## 규칙 한눈에

- **검증**: `@Body(new ZodValidationPipe(Schema))`. 실패는 `400 VALIDATION_ERROR` + `details[{ path, message }]` (목업과 같은 문구).
- **오류**: 서비스는 `throw new DomainError(code, message?, details?)`. domain 규칙이 돌려준 실패는 `unwrap(result)`로 던져요. 전역 필터가 `{ error: { code, message, details? } }`와 코드별 HTTP 상태(`@chagok/domain`의 `ERROR_STATUS`)로 바꿔요. 알 수 없는 예외는 `INTERNAL` 500이고 스택은 로그에만 남아요.
- **직렬화**: 금액 `BigInt`↔`number`, 수량 `Decimal`→`number`, `@db.Date`↔`YYYY-MM-DD`는 `src/shared/serialize.ts`로만 바꿔요 (영업일은 UTC 자정 `Date`로 저장하고 시간대 보정을 하지 않아요).
- **import**: api는 web을 import하지 않아요. `@chagok/contracts`·`@chagok/domain`만 공유해요.

## 빌드 방식 (왜 webpack + SWC인가)

`@chagok/contracts`·`domain`은 TS 소스를 그대로 export해요(빌드 단계 없음). 그런데 Nest DI는 데코레이터 메타데이터가 필요해서 esbuild·tsx로는 안 돼요.

- **번들 (`nest build`, webpack + `swc-loader`)**: SWC가 데코레이터 메타데이터를 만들고, `@chagok/*`는 번들에 넣어요(Node가 `node_modules` 안의 `.ts`를 직접 못 읽어요). 나머지 의존성은 번들하지 않고 런타임에 require해요. 설정은 `webpack.config.cjs`.
- **테스트 (vitest + `unplugin-swc`)**: 같은 SWC 설정이에요.
- **dev (`nest start --watch`)**: 같은 webpack 설정으로 다시 빌드하고 다시 띄워요.

`consistent-type-imports` ESLint 규칙은 이 패키지에서만 꺼요. 생성자 타입을 `import type`으로 바꾸면 Nest 주입이 깨져요.

## 인증

- **세션**: 쿠키 `chagok_session` = 무작위 32바이트(base64url). `HttpOnly; SameSite=Lax; Path=/; Max-Age=30일`, `NODE_ENV=production`이면 `Secure`. DB `Session.id`에는 토큰의 sha256 hex만 저장하고, 만료된 세션은 없는 것으로 봐요(조회 때 지워요). 인증된 요청마다 확인해서, 만든 지(마지막 갱신 뒤) 하루 이상 지났으면 만료를 30일 뒤로 미루고 쿠키를 다시 내려요(슬라이딩).
- **비밀번호**: `node:crypto` scrypt, 무작위 salt 16바이트. `scrypt$N$r$p$salt$hash`(base64)로 저장하고 `timingSafeEqual`로 비교해요. 없는 이메일로 로그인해도 더미 해시 비교를 해서 시간 차이를 줄여요.
- **가드**: 전역 `AuthGuard`(`APP_GUARD`)가 기본으로 모든 엔드포인트를 막아요. 공개로 열려면 컨트롤러·핸들러에 `@Public()`(지금은 signup·login·logout·health). 인증된 요청에는 `{ userId, storeId }`가 붙고, 컨트롤러는 `@CurrentAuth() auth: AuthContext`로 받아 **모든 쿼리를 `auth.storeId`로 제한**해요.
- **시도 횟수 제한**: 로그인은 IP+이메일 15분 실패 5번·IP 15분 실패 30번, 가입은 IP 1시간 10번. 넘으면 `429 TOO_MANY_REQUESTS` + `Retry-After` (API-SPEC 3). 규칙은 `@chagok/domain`의 `AuthAttemptLimiter`(목업과 같이 써요), api는 `AuthModule`의 provider로 프로세스 메모리에서 세요(인스턴스 하나 기준). scrypt보다 먼저 시도를 잡아서 동시 요청도 한도를 넘지 않아요. e2e의 `createTestApp`은 한도를 사실상 끄고, `auth-rate-limit.e2e.test.ts`만 실제 한도로 돌려요.
- **이메일**은 소문자로 바꿔 저장해요(대소문자만 다른 중복 가입 방지). 동시 가입은 DB 유니크(P2002)도 `409 CONFLICT`로 바꿔요.

### 시도 제한과 프록시 (`TRUST_PROXY`)

- 시도 제한은 `req.ip`로 세요. IPv6는 /64로 묶고, `::ffff:1.2.3.4`는 IPv4로 풀어요 (`src/auth/client-ip.ts`).
- web은 `/api/v1/*`를 **Next rewrites**로 api에 넘겨요. 그래서 api가 보는 연결 주소는 항상 Next 서버예요. `TRUST_PROXY`가 없으면 모든 사용자가 IP 하나로 묶여서, 누군가 몇 번 틀리면 모두의 로그인·가입이 막혀요. `NODE_ENV=production`인데 비어 있으면 시작할 때 경고를 남겨요.
- Next rewrites는 `X-Forwarded-For`에 자기 주소를 덧붙이지 않고 받은 헤더를 그대로 넘겨요. 그래서 web 앞에 이 헤더를 붙여 주는 로드밸런서·플랫폼이 있어야 하고, `TRUST_PROXY=1`이면 그 로드밸런서가 붙인 맨 오른쪽 주소를 클라이언트로 봐요. 로드밸런서가 더 있으면 그만큼 숫자를 올려요.
- 꺼져 있으면 `X-Forwarded-For`를 무시해요 (헤더로 IP를 꾸며 우회할 수 없어요). api를 밖에 바로 열면서 `true`를 쓰지 않아요.
