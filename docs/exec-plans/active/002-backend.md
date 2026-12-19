# 002 — 백엔드 (M2: NestJS + Prisma + PostgreSQL)

> 상태: **확정** (2026-12-19, 결정은 아래 "결정" 절).

## 목표

목업 API 서버(MSW 핸들러)가 하던 `/api/v1` 응답을 NestJS + PostgreSQL로 바꿔요. 기준은 [API-SPEC](../../api/API-SPEC.md), [DATA-MODEL](../../architecture/DATA-MODEL.md), [ARCHITECTURE 7·8절](../../architecture/ARCHITECTURE.md#7-api-m2)이에요.

- 성공 기준: web의 `API_ORIGIN`만 NestJS로 바꿔도 8개 화면이 그대로 동작해요 (UI 코드 변경 없음).
- 인증은 진짜로 해요: 이메일 + 비밀번호(argon2), `httpOnly` 세션 쿠키.
- 목업 서버는 지우지 않아요. web 컴포넌트·훅 테스트와 스크린샷 시나리오(`/__mock/scenario`)에 계속 써요.

## 제약

| 제약                                      | 영향                                                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Node 20.10.0 고정 (관리자 권한 없음)      | Prisma 7은 Node 20.19+ 필요 → **Prisma 6.x 고정**. NestJS 11은 Node 20+라 가능. 새 패키지는 설치 전 `engines` 확인 |
| 로컬에 Docker·PostgreSQL 없음 (설치 불가) | 로컬 DB는 npm으로 받는 PostgreSQL 바이너리(`embedded-postgres`)로 띄워요. CI는 GitHub Actions `services: postgres` |
| `main` 브랜치 보호 (`verify + build`)     | api의 typecheck·lint·test가 `pnpm verify`에 들어가야 해요. DB가 필요한 e2e도 CI에서 돌아야 해요                    |

## 진행 순서

각 단계는 이슈 → 브랜치 → PR → `/code-review` → 사용자 승인 후 머지예요. 3단계(인증) 뒤로는 001처럼 슬라이스별 병렬 스레드가 가능해요.

- [ ] 0. 스파이크: Windows + Node 20.10에서 `embedded-postgres` + Prisma 6 + NestJS 11이 실제로 뜨는지 확인 (버린 브랜치여도 돼요, 결과만 이 문서에 기록)
- [ ] 1. 규칙 패키지: 목업의 순수 규칙(`shared/mocks/operations/*`, `aggregate.ts`, `seed.ts`)을 `packages/domain`(`@chagok/domain`, contracts만 의존)으로 옮기고 목업이 그걸 쓰게 해요. 동작 변화 없음(기존 web 테스트 그대로 통과). ARCHITECTURE 2절·AGENTS.md 모노레포 지도 갱신
- [ ] 2. 하네스: `apps/api` 패키지, Nest 부트스트랩, Prisma 스키마 전체 + 첫 마이그레이션, Zod 검증 파이프, 오류 envelope 필터, `pnpm dev:api`, `pnpm verify`·CI에 api 포함, e2e 테스트 틀
- [ ] 3. 인증 + 매장: `POST /auth/signup·login·logout`, `GET /auth/me`, `GET·PATCH /store`, 세션 가드(현재 사용자의 매장으로 범위 제한). 가입 때 기본 카테고리 6개 생성
- [ ] 4. 매출·지출·카테고리 (API-SPEC 6~8절, `DAY_CLOSED`·카테고리 중복·마지막 보관 규칙)
- [ ] 5. 재고 (9절, `INSUFFICIENT_STOCK`, 조정 기록)
- [ ] 6. 마감 (10절, 스냅샷 저장·다시 열기)
- [ ] 7. 대시보드·운영 기록 (5·11절, activities 커서 페이지네이션)
- [ ] 8. 전환: web을 NestJS에 붙여 8개 화면 수동 확인(390·1280), 실제 로그인 흐름 확인, 개발 시드 스크립트, 문서(ARCHITECTURE·API-SPEC·AGENTS.md) 갱신

## 슬라이스 완료 기준

- [ ] 엔드포인트마다 e2e: 정상 · 검증 오류 · 인증 없음(401) · 도메인 오류
- [ ] 응답을 contracts 스키마로 `parse`해서 통과 (테스트에서)
- [ ] 다른 매장 데이터에 접근하면 `NOT_FOUND` (범위 제한 테스트)
- [ ] 목업 서버와 같은 요청에 같은 모양·같은 오류 코드 (아래 "동등성 테스트")
- [ ] `pnpm verify` + CI 통과

## 설계 메모 (초안)

| 항목      | 초안                                                                                                                                                |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 구조      | Nest 모듈 = ARCHITECTURE 7절 표 (`auth` `store` `sales` `expenses` `expense-categories` `inventory` `closings` `dashboard` `activities`) + `prisma` |
| 검증      | `ZodValidationPipe(schema)`에 contracts 입력 스키마를 그대로. 실패는 `VALIDATION_ERROR` + `details[{ path, message }]`                              |
| 오류      | 도메인 예외(`DomainError(code)`) → 전역 필터가 `{ error: { code, message, details? } }`로. 알 수 없는 예외는 `INTERNAL`, 스택은 로그에만            |
| 금액      | 최대 9,999,999,999라 int4를 넘어요 → Prisma `BigInt`, 응답에서 `number`로 (2^53 안이라 안전)                                                        |
| 수량      | `Decimal(10,2)` → 응답에서 `number`                                                                                                                 |
| 영업일    | `@db.Date` 컬럼, 문자열 `YYYY-MM-DD`로 주고받음. "오늘"은 서버가 KST로 계산                                                                         |
| ID        | `cuid()` (DATA-MODEL의 "M2에서 확정" 항목)                                                                                                          |
| 세션      | `Session` 테이블(id = 무작위 토큰의 해시, userId, expiresAt). 쿠키 `chagok_session`, 30일, 슬라이딩 갱신. DATA-MODEL에 엔티티 추가                  |
| 비밀번호  | `argon2` (Windows 프리빌트 바이너리 확인은 스파이크에서)                                                                                            |
| 집계      | 대시보드·마감 미리보기는 SQL `groupBy`/`sum`으로 계산, 저장하지 않음 (마감 스냅샷만 저장)                                                           |
| 운영 기록 | 변경과 같은 트랜잭션에서 `Activity` 추가 (append-only)                                                                                              |
| 테스트    | vitest + supertest, 테스트마다 트랜잭션 롤백 또는 스키마 초기화. 로컬은 `embedded-postgres`, CI는 서비스 컨테이너                                   |

### 동등성 테스트

목업 서버와 NestJS가 같은 명세를 구현하므로, 같은 요청 시나리오(가입 → 매출 추가 → 마감 → 마감된 날 수정 시도 → …)를 두 서버에 보내 응답 모양과 오류 코드를 비교해요. 목업이 화면 테스트의 기준으로 남는 동안 둘이 어긋나지 않게 해 줘요.

## 결정 (2026-12-19, 사용자)

| 질문             | 결정                                     | 이유                                                                                                         |
| ---------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 도메인 규칙 공유 | `packages/domain`으로 옮겨 목업·api 공유 | 규칙이 한 곳이라 어긋나지 않아요. 집계만 api에서 SQL로 다시 짜요 (메모리 배열 계산은 데이터가 쌓이면 느려요) |
| 로컬 DB          | `embedded-postgres`                      | 관리자 권한·계정 없이 진짜 PostgreSQL. CI는 Actions 서비스 컨테이너                                          |
| 목업 서버        | 유지                                     | web 화면 테스트·스크린샷 시나리오(빈·에러 상태)에 계속 써요                                                  |
| 배포             | 이번 단계에서 빼요                       | ARCHITECTURE 11절대로 M3에서 비용·운영 부담을 비교해 정해요                                                  |

## Do Not Touch

- `docs/design/DECISIONS.md` — 사용자 승인 없이 수정하지 않아요
- `packages/contracts`는 계속 `zod`만 의존해요. `packages/domain`은 contracts만 의존하고 web·api를 import하지 않아요
- web UI 코드 — 전환은 `API_ORIGIN`으로만. 화면을 고쳐야 하면 명세가 어긋났다는 뜻이라 명세부터 봐요
- 이유 없이 새 의존성을 추가하지 않아요. Node 20.10 제약 때문에 버전은 고정해요
