# 백엔드 결정 (M2 뼈대)

`apps/api`는 아직 만들지 않아요 (AGENTS.md). 여기는 M2에서 **다시 논의하지 않을 결정**과 **M2 시작 때 정할 것**만 적어요. 기준: [ARCHITECTURE 7절](../architecture/ARCHITECTURE.md#7-api-m2) · [API-SPEC](../api/API-SPEC.md) · [DATA-MODEL](../architecture/DATA-MODEL.md).

## 결정된 것

| 주제        | 결정                                                                                                                                                                                                                                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 구조        | 모듈 = 리소스 (`sales` `expenses` `closings` …). `controller`(파싱·응답만) → `service`(규칙·트랜잭션, HTTP를 몰라요) → Prisma. controller가 Prisma를 직접 쓰지 않아요                                                               |
| 계약        | 요청은 `@chagok/contracts` Zod를 쓰는 pipe로 검증 (class-validator·DTO 클래스 없음). 응답도 contracts 타입. api에 새 스키마를 만들지 않아요                                                                                         |
| 매장 범위   | URL에 `storeId`가 없어요. **인증 가드가 세션에서 `storeId`를 꺼내 요청 컨텍스트에 넣고**, service는 그 값을 인자로 받아 모든 `where`에 넣어요. service가 세션을 직접 읽지 않아요. `where`에 `storeId`가 빠진 쿼리는 리뷰에서 막아요 |
| 영업일      | "오늘"과 `businessDate` 기본값은 **서버가 KST로 계산**해요. 서버 시간대(UTC)로 `new Date().toISOString().slice(0,10)`을 쓰지 않아요 ([DOMAIN 1](DOMAIN.md#1-영업일은-kst-문자열이에요))                                             |
| 금액·수량   | 금액은 `Int`(정수 원). 수량은 `decimal(10,2)`이고 계산은 소수 연산이 아니라 DB `increment`나 `Decimal`로 (JS `number` 덧셈 금지)                                                                                                    |
| 오류        | 예외 필터가 envelope `{ error: { code, message, details? } }`를 만들어요. service는 도메인 예외(`DayClosedError` 등)를 던지고 필터가 코드·HTTP로 바꿔요. 새 코드는 API-SPEC과 contracts를 먼저 바꿔요                               |
| 마감·재오픈 | 스냅샷 저장 + 상태 변경을 **한 `$transaction`**. `cashExpected`·`cashDiff`는 서버가 계산해 스냅샷으로 저장하고, 클라이언트 미리보기는 같은 규칙이에요                                                                               |
| 마감 보호   | 매출·지출 변경은 트랜잭션 안에서 해당 날짜의 마감 상태를 읽고 `closed`면 `DAY_CLOSED`. 읽기와 쓰기 사이에 마감되는 경쟁을 막아요                                                                                                    |
| 재고 조정   | 조정 기록 + 수량 갱신(+ 운영 기록)을 한 트랜잭션. 결과가 0 미만이면 `INSUFFICIENT_STOCK`로 거절                                                                                                                                     |
| 멱등성      | **범위 밖이에요.** 중복 POST 방지는 클라이언트(버튼 잠금, mutation 재시도 0)가 맡아요                                                                                                                                               |
| 로깅        | Nest `Logger`만 (`console.log` 금지), 비밀번호·세션 값 금지. 4xx는 `warn` 이하, 5xx는 `error`                                                                                                                                       |

## Prisma

- 모델 `PascalCase` 단수 + `@@map("snake_case_복수")`, 필드 `camelCase` + `@map`, enum 값은 contracts와 같게.
- 마이그레이션 SQL은 손으로 고치지 않고 새 마이그레이션을 만들어요. 스키마 변경 → 마이그레이션 → contracts·DATA-MODEL 문서를 **같은 PR**에서 맞춰요.
- 시드는 M1 MSW 시드와 같은 모양이에요.

## 테스트

- 규칙(마감 계산, 재고 부족 판정)은 Prisma 없이 순수 함수로 분리해 단위 테스트해요. 엔드포인트는 정상·오류 e2e를 실제 PostgreSQL에서 돌려요.

## M2 시작 때 정할 것

- [ ] e2e 방식 (testcontainers / CI postgres)
- [ ] repository 계층 분리 여부
- [ ] 재고 동시성 (`increment` vs 낙관적 잠금)
- [ ] 요청 id·로그 형식
- [ ] ESLint·Prettier 설정 공유 방법
