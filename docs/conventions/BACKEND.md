# 백엔드 컨벤션 (M2 뼈대)

> **세부는 M2 시작 시 확정해요.** 이 문서는 지금 정해 둘 수 있는 방향만 적은 뼈대예요. 미정인 것은 "(미정)"으로 표시했어요. `apps/api`는 아직 만들지 않았어요 (AGENTS.md: 지금은 건드리지 않음).

기준: [ARCHITECTURE 7절](../architecture/ARCHITECTURE.md#7-api-m2) · [API-SPEC](../api/API-SPEC.md) · [DATA-MODEL](../architecture/DATA-MODEL.md)

## 1. 구조

- **NestJS 모듈 = 리소스** 하나. 모듈 이름은 `auth` `store` `sales` `expenses` `expense-categories` `inventory` `closings` `dashboard` `activities` (ARCHITECTURE 표).
- 각 모듈: `controller`(얇게) → `service`(비즈니스 규칙) → `Prisma`(영속성).
  - **controller**: 요청 파싱·검증, service 호출, 응답 반환만 해요. 규칙·쿼리를 두지 않아요.
  - **service**: 규칙(마감된 날 수정 금지 등)과 트랜잭션을 가져요. HTTP를 몰라요.
  - **Prisma**: service에서만 접근해요. controller가 `PrismaService`를 직접 쓰지 않아요.
- 파일 이름은 Nest 관례 `sales.controller.ts`, `sales.service.ts`, `sales.module.ts` (kebab-case).

## 2. 계약(contracts)

- 요청 검증은 **`@chagok/contracts`의 Zod 스키마를 쓰는 Zod pipe**로 해요 (class-validator·DTO 클래스를 따로 만들지 않아요).
- **응답도 contracts 타입**이에요. service 반환값을 contracts 스키마로 `parse`하거나 타입으로 맞춰서, web과 모양이 어긋나지 않게 해요.
- Zod 스키마는 contracts에만 둬요 (api에 새 스키마를 만들지 않아요).

## 3. 데이터 규칙

- **모든 쿼리는 현재 사용자 매장(`storeId`)으로 범위를 제한해요.** URL에 storeId는 없고, 세션에서 얻어요. `where`에 `storeId`가 빠진 쿼리는 리뷰에서 막아요.
- **날짜는 KST 영업일** `YYYY-MM-DD` 문자열, 타임스탬프는 UTC ISO-8601 ([ARCHITECTURE 9절](../architecture/ARCHITECTURE.md#9-날짜시간)). "오늘"은 서버가 KST로 결정해요.
- **금액은 정수 원**이에요. `Int`(또는 필요하면 `BigInt`)로 저장하고 소수·`Float`·`Decimal`을 쓰지 않아요 (ADR).
- 삭제는 보관(soft delete)이 필요한 곳(카테고리 등)은 DATA-MODEL을 따라요.

## 4. 오류

- **예외 필터**가 공통 envelope `{ error: { code, message, details? } }`를 만들어요. service는 도메인 예외를 던지고, 필터가 코드·HTTP 상태로 바꿔요.
- 코드·상태는 [API-SPEC 오류 표](../api/API-SPEC.md)를 그대로 써요 (예: `DAY_CLOSED` 409). 새 코드는 API-SPEC과 contracts를 먼저 바꿔요.
- `message`는 **해요체** 문구예요 (UX-WRITING).
- 예상 못 한 오류는 500 + 일반 문구로 응답하고 상세는 로그에만 남겨요.

## 5. 트랜잭션

- 여러 테이블을 바꾸는 작업은 **`prisma.$transaction`** 으로 묶어요. 아래는 반드시 트랜잭션이에요.
  - **마감·재오픈**: 마감 스냅샷 저장 + 상태 변경
  - **재고 조정**: 조정 기록 추가 + 품목 수량 갱신 (+ 운영 기록)
- 트랜잭션 안에서는 외부 호출(네트워크)을 하지 않아요.
- 동시 수정이 문제 되는 곳(재고 수량)은 증감 연산(`increment`) 또는 낙관적 잠금을 써요 (미정).

## 6. Prisma

| 대상   | 규칙                                     | 예                                              |
| ------ | ---------------------------------------- | ----------------------------------------------- |
| 모델   | `PascalCase` **단수**                    | `Sale`, `ExpenseCategory`                       |
| 테이블 | `snake_case` **복수**, `@@map`           | `@@map("sales")`, `@@map("expense_categories")` |
| 필드   | `camelCase`, 컬럼은 `@map("snake_case")` | `createdAt @map("created_at")`                  |
| enum   | 값은 contracts의 값과 같게               | `card`, `cash`                                  |

- 마이그레이션 이름은 **동사 + 대상**, snake_case: `create_sales`, `add_closing_snapshot`. 생성된 마이그레이션 SQL은 손으로 고치지 않고, 고쳐야 하면 새 마이그레이션을 만들어요.
- 스키마 변경 → 마이그레이션 → contracts·DATA-MODEL 문서를 **같은 PR에서** 맞춰요.
- 시드는 카페 기준 데이터를 M1 MSW 시드와 같은 모양으로 만들어요.

## 7. 로깅

- Nest `Logger`를 써요 (`console.log` 금지). 로그에 비밀번호·세션 값·개인정보를 남기지 않아요.
- 요청마다 요청 id를 붙이고 오류 로그에 포함해요 (구체 방식 미정).
- 로그 레벨: 예상된 도메인 오류(4xx)는 `warn` 이하, 예상 못 한 오류(5xx)는 `error`.

## 8. 테스트

- 단위: service 규칙(마감 계산, 재고 부족 판정 등)은 Prisma를 mock하지 않고 순수 함수로 분리해서 테스트해요.
- **e2e**: 엔드포인트마다 정상·오류 케이스 ([ARCHITECTURE 10절](../architecture/ARCHITECTURE.md#10-테스트-전략)). 실제 PostgreSQL을 쓰는 방식(**testcontainers 또는 CI의 postgres 서비스**)은 **(미정)** 이에요. M2 시작 때 정해요.
- 테스트 러너·파일 위치는 web과 같게 `*.test.ts` / e2e는 `test/` (미정).

## 9. M2 시작 때 정할 것

- [ ] e2e 방식 (testcontainers / CI postgres)
- [ ] ORM 접근 계층 (repository 분리 여부)
- [ ] 로깅 형식과 요청 id
- [ ] 동시성 제어 방식(재고)
- [ ] ESLint·Prettier 설정 공유 방법 (web과 같은 컨벤션 규칙 적용)
