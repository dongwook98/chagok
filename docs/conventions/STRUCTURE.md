# 구조 규칙 — 이 코드, 어디에 둬요?

폴더 구조와 import 규칙은 [AGENTS.md](../../AGENTS.md)에 있고 ESLint가 강제해요. 도메인 목록과 의존 그래프는 [ARCHITECTURE 3](../architecture/ARCHITECTURE.md)이 기준이에요. 이 문서는 **"그래서 이 파일은 어디예요?"** 를 정해요.

## 1. 판단 순서

위에서부터 처음 "예"인 곳에 둬요.

1. Zod 스키마·도메인 타입·enum 라벨인가? → `packages/contracts`
   - 저장소와 무관한 비즈니스 규칙(마감 계산·재고 조정·카테고리 중복·집계·시드·날짜/금액 함수)이고 서버(목업·api)도 쓰는가? → `packages/domain`
2. 차곡 도메인(매출·지출·재고…)을 몰라도 쓸 수 있나? → `shared/<세그먼트>`
3. 한 도메인의 데이터·행동인가? → `domains/<그 도메인>`
4. 여러 도메인을 조합하는 화면인가? → `domains/dashboard` 또는 `domains/app-shell`
5. URL 하나에 대응하는 라우트 파일인가? → `app/` (화면 컴포넌트 하나만 그려요)

애매하면 **사용처에 가깝게** 두고, 두 번째 사용처가 생기면 그때 옮겨요.

## 2. 도메인 안의 세그먼트

| 세그먼트      | 넣는 것                                                  | 예 (`domains/sales`)                                                |
| ------------- | -------------------------------------------------------- | ------------------------------------------------------------------- |
| `components/` | 화면·폼·목록 컴포넌트 (`PascalCase.tsx`)                 | `SalesScreen` `SalesList` `SaleRow` `AddSaleForm`                   |
| `hooks/`      | 쿼리·mutation이 아닌 커스텀 훅 ([HOOKS](HOOKS.md))       | `use-sale-form.ts`                                                  |
| `api/`        | 쿼리 키, `queryOptions`, mutation 훅 ([QUERY](QUERY.md)) | `sales.queries.ts` (`salesKeys`, `salesQueries`), `use-add-sale.ts` |
| `model/`      | Zustand 스토어, 순수 함수 (React 없음)                   | `sales-comparison.ts` (`getSalesComparison`)                        |
| `index.ts`    | 공개 API. 다른 도메인·`app`이 쓰는 것만 내보내요         | `SalesScreen`, `AddSaleForm`, `salesKeys`                           |

- 빈 세그먼트를 미리 만들지 않아요. 파일이 2개 이하면 세그먼트 없이 도메인 바로 아래에 둬도 돼요.
- 세그먼트 안에 하위 폴더는 한 단계까지만 (`components/sale-form/`). 더 깊어지면 도메인을 다시 봐요.
- 테스트는 대상 옆에 `*.test.ts(x)`로 둬요.

## 3. 결정 표

| 코드                                                                       | 위치                                                                                                  |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `SalesEntry`, `CreateSalesEntrySchema`, `PAYMENT_METHOD_LABELS`            | `packages/contracts/src/sales.contract.ts`                                                            |
| `formatWon`, `parseWon`, `todayKst`, `toCenti`                             | `shared/lib`                                                                                          |
| `Button`, `Card`, `Amount`, `NumberKeypad`, `BottomSheet`, `AsyncBoundary` | `shared/ui`                                                                                           |
| 차트 래퍼 (Recharts)                                                       | `shared/chart` (별도 세그먼트, lazy)                                                                  |
| fetch 클라이언트, `ApiError`                                               | `shared/api`                                                                                          |
| 화면 문구 상수 (`ERR.*`, `TOAST.*`)                                        | `shared/config/copy.ts`                                                                               |
| MSW 핸들러·메모리 DB·시드·테스트 빌더                                      | `shared/mocks`                                                                                        |
| 재고 부족 판정 `isLowStock`, 재고 배지                                     | `domains/inventory/model`, `components`                                                               |
| "어제보다 …원 더 벌었어요" 계산                                            | `domains/dashboard/model/sales-comparison.ts` (`sales` 도메인에 S1 말고 쓰는 곳이 생기면 그때 옮겨요) |
| 매출 추가 폼 + `useAddSale`                                                | `domains/sales/components`, `api`                                                                     |
| 마감 여부 확인 (매출·지출 수정 막기)                                       | `domains/closing` 공개 API (`useClosing`)                                                             |
| 지출 카테고리 관리 UI (설정 화면에서 사용)                                 | `domains/expenses` → `store`가 import                                                                 |
| 대시보드 요약 카드·차트 조합                                               | `domains/dashboard/components`                                                                        |
| 사이드바·하단 탭·헤더, ＋입력 시트, 시트 열림 스토어                       | `domains/app-shell`                                                                                   |
| 라우트 `app/(app)/sales/page.tsx`                                          | `app/` — `<SalesScreen />` 한 줄                                                                      |

## 4. 도메인끼리

- **허용 방향만 import해요** (AGENTS.md 표, lint가 막아요). 그래프에 없는 방향이 필요하면 다음 중 하나로 풀어요.

| 상황                                  | 해결                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| A와 B가 같은 순수 함수·UI를 씀        | 도메인 지식이 없으면 `shared`로. 있으면 한쪽 도메인에 두고 그래프에 방향을 추가 (PR)      |
| A의 mutation이 B의 쿼리를 갱신해야 함 | 허용 방향이면 B의 `xxxKeys`를 import. 아니면 공통 상위(`dashboard` 등) 키 prefix로 무효화 |
| 화면이 A·B를 나란히 보여줌            | `dashboard`·`app-shell`처럼 조합 도메인에서 조립                                          |
| 위에서 값·동작이 필요함               | props·콜백(`onDone`, `onSelect`)으로 받아요. 위 도메인을 import하지 않아요                |

- `index.ts`에는 **다른 곳이 실제로 쓰는 것만** 내보내요. 내부 컴포넌트까지 다 내보내지 않아요.
- `index.ts`에 무거운 모듈(차트 등)을 섞지 않아요 ([PITFALLS](PITFALLS.md)).

## 5. app/

- `page.tsx`는 화면 쿼리 prefetch + `HydrationBoundary` + 도메인 화면 하나예요 ([RENDERING 1](RENDERING.md#1-라우트별-방식)). 그 밖의 로직·스타일은 두지 않아요.
- `layout.tsx`는 라우트 그룹 틀(`(app)` = `AppShell`)과 `metadata`만.
- 예외: 개발 전용 라우트의 `_components/`는 그 라우트만 써요 (`/design`).
