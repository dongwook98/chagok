# 이 코드, 어디에 둬요?

FSD 레이어 표(`app → widgets → features → entities → shared`)는 [AGENTS.md](../../AGENTS.md)에 있고 ESLint가 강제해요. 이 문서는 표만으로는 못 정하는 **"그래서 이 코드는 어느 칸이에요?"** 를 차곡의 실제 이름으로 정해 둬요. 슬라이스 목록은 [ARCHITECTURE 3.2](../architecture/ARCHITECTURE.md#32-슬라이스-맵)가 기준이에요.

## 1. 결정 표

| 코드                                                                 | 위치                                                   | 이유                                                           |
| -------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------- |
| `SalesEntry` 타입, `CreateSalesEntrySchema`, `PAYMENT_METHOD_LABELS` | `packages/contracts/src/sales.contract.ts`             | web·api가 같이 써요. Zod 스키마는 contracts에만                |
| `formatWon`, `parseWon`, `getBusinessDate`, `toCenti`                | `shared/lib`                                           | 도메인을 몰라도 되는 순수 함수                                 |
| `useBusinessDate()`                                                  | `shared/lib`                                           | 화면·슬라이스 무관, 시계에만 의존                              |
| `Button`, `Card`, `NumberKeypad`, `BottomSheet`                      | `shared/ui`                                            | 차곡 토큰으로 재정의한 범용 UI                                 |
| 차트 래퍼 (Recharts)                                                 | `shared/ui/chart` (별도 진입점, lazy)                  | [PITFALLS 2](PITFALLS.md#2-barrel에-무거운-모듈을-넣지-않아요) |
| fetch 클라이언트, `ApiError`, 오류 코드 → 문구 매핑                  | `shared/api` (문구는 `shared/config/copy.ts`)          | 모든 슬라이스가 같은 방식으로 오류를 다뤄요                    |
| 화면 문구 상수 (`ERR.*`, `TOAST.*`)                                  | `shared/config/copy.ts`                                | [UX-WRITING](../UX-WRITING.md) 키를 한 곳에                    |
| MSW 핸들러·메모리 DB·시드·테스트 데이터 빌더                         | `shared/mocks`                                         | 브라우저·테스트가 같은 핸들러를 써요                           |
| `saleKeys`, `saleQueries` (조회 `queryOptions`)                      | `entities/sale/api/sale.queries.ts`                    | 키 소유자는 조회를 소유한 엔티티                               |
| 매출 목록 한 줄 (표시만, 클릭 동작 없음)                             | `entities/sale/ui/SaleRow.tsx`                         | 엔티티 = "무엇을 보여주나"                                     |
| 재고 부족 판정 `isLowStock(item)`, 재고 배지                         | `entities/inventory-item`                              | 여러 화면이 같은 판정을 써요                                   |
| `getSalesComparison` ("어제보다 …")                                  | `entities/sale/lib`                                    | 매출 값에서 나오는 도메인 문구                                 |
| "매출 추가" 폼 + `useCreateSale` mutation                            | `features/add-sale`                                    | 사용자 행동 = mutation + 폼                                    |
| 매출 수정·삭제 (확인 다이얼로그 포함)                                | `features/edit-sale`                                   | 추가와 다른 행동이라 슬라이스를 나눠요                         |
| 오늘 매출·지출·월 누적·마감 상태를 묶은 요약 카드                    | `widgets/dashboard-summary`                            | 여러 엔티티를 조합하는 화면 덩어리                             |
| ＋입력 시트 (`add-sale`·`add-expense`·`adjust-stock` 선택·조립)      | `widgets/quick-entry-sheet`                            | features끼리 못 부르니 위 레이어에서 조립                      |
| 입력 시트 열림/종류 Zustand 스토어                                   | `widgets/quick-entry-sheet/model/quick-entry.store.ts` | UI를 소유한 슬라이스 안. `index.ts`로 훅만 노출                |
| ＋입력 버튼 (사이드바·하단 탭에서 시트 열기)                         | `widgets/app-shell`이 store의 `open`만 호출            | 시트 본체는 모르고 `open()`만 안다                             |
| 사이드바 / 하단 탭 / 헤더                                            | `widgets/app-shell`                                    | 라우트 공통 틀                                                 |
| 라우트 파일 `app/(app)/dashboard/page.tsx`                           | `app`                                                  | 위젯을 배치만. 로직·UI 없음                                    |
| 다른 슬라이스 두 곳이 같은 코드를 쓰게 됨                            | 한 층 아래로 (엔티티 또는 `shared`)                    | 아래 3절                                                       |

## 2. 판단 순서

```mermaid
flowchart TD
  A["새 코드"] --> B{"Zod 스키마·타입·<br/>enum 라벨인가?"}
  B -- 예 --> C["packages/contracts"]
  B -- 아니오 --> D{"차곡 도메인을 몰라도<br/>쓸 수 있나?"}
  D -- 예 --> E["shared (ui / lib / api / config / mocks)"]
  D -- 아니오 --> F{"사용자가 무언가를 하나?<br/>(mutation·폼·확인)"}
  F -- 아니오 --> G{"여러 엔티티·features를<br/>조합하나?"}
  G -- 아니오 --> H["entities/&lt;x&gt;<br/>(조회 훅·표시용 UI·도메인 계산)"]
  G -- 예 --> I["widgets"]
  F -- 예 --> J{"다른 features나<br/>여러 엔티티를 부르나?"}
  J -- 아니오 --> K["features/&lt;action&gt;"]
  J -- 예 --> I
```

의심스러우면 **아래 레이어**에 두고, 두 번째 사용처가 생기면 그때 올려요.

## 3. 같은 레이어끼리는 서로 몰라요

| 규칙                                             | 어떻게                                                                                           |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `entities`는 다른 `entities`를 import하지 않아요 | 공통 타입은 contracts에서 가져와요. 두 엔티티 데이터를 합치는 건 features/widgets에서 해요       |
| `features`는 다른 `features`를 import하지 않아요 | 조립은 `widgets`가 해요 (`quick-entry-sheet`가 `add-sale`·`add-expense`를 나란히 두는 식)        |
| 둘이 같은 걸 필요로 해요                         | 한 층 아래로 옮겨요. 예) `add-sale`과 `edit-sale`이 쓰는 금액 입력 필드 → `shared/ui/MoneyField` |
| 위에서 값이 필요해요                             | props·콜백으로 내려받아요 (`onDone`, `onSelect`). 위 레이어를 import하지 않아요                  |
| 다른 엔티티의 쿼리 키를 무효화해야 해요          | 그 엔티티 `index.ts`가 내보내는 `xxxKeys`를 써요 (`closingKeys` 등)                              |

```tsx
// ❌ features/add-sale 안에서
import { AdjustStockForm } from "@/features/adjust-stock";

// ✅ widgets/quick-entry-sheet 안에서 조립
import { AddExpenseForm } from "@/features/add-expense";
import { AddSaleForm } from "@/features/add-sale";
```

**lint가 막는 것**: 레이어 방향(아래→위 import), 슬라이스 내부 deep import. **lint가 못 막는 것**: 같은 레이어 다른 슬라이스의 `index.ts`를 import하는 것. 위 표의 앞 두 줄은 지금은 리뷰가 확인해요 (레이어 내부 슬라이스 간 import 규칙은 슬라이스가 늘면 ESLint에 추가해요).

## 4. 자주 헷갈리는 경계

- **조회 훅은 `entities`, mutation 훅은 `features`예요.** 같은 목록을 보여주는 위젯이 mutation 성공 후 갱신되는 건 `invalidateQueries`가 이어줘요. 서로 import하지 않아요.
- **엔티티 UI는 클릭해도 아무 일도 안 일어나요.** 행을 눌러 수정 시트를 여는 건 위(`widgets/sales-list`)가 `onClick`을 내려줘요.
- **`widgets`는 라우트 하나에 묶이지 않아요.** `quick-entry-sheet`는 `/dashboard` `/sales` `/expenses`에서 같이 써요. 라우트별 조합은 `app/`의 page가 해요.
- **`app/`에 `components/` 폴더를 만들지 않아요.** 라우트 전용 UI도 위젯으로 둬요 (예: `widgets/closing-panel`).
- **Zustand 스토어를 `shared`에 두는 건 정말 앱 전체 UI 상태일 때만이에요** (예: 사이드바 접힘). 특정 UI의 상태는 그 UI를 가진 슬라이스의 `model/`에 둬요.

## 5. FSD를 가볍게 써요

차곡은 화면 8개·엔티티 7개 규모라 FSD를 그대로 다 쓰면 형식이 내용보다 많아져요. 이렇게 줄여서 써요.

- **슬라이스는 필요할 때 만들어요.** 한 화면에서만 쓰고 커질 일이 없으면 위 레이어(widget·라우트)에 그대로 둬요. 두 번째로 쓰일 때 아래로 내려요.
- **세그먼트는 있는 것만.** 빈 `ui/ model/ api/ lib/` 폴더를 미리 만들지 않아요. 파일이 하나면 슬라이스 바로 아래에 둬도 돼요.
- **widget은 "여러 슬라이스를 조립하는 화면 블록"일 때만.** 애매하면 feature에 둬요.
- **app = Next 라우트 + Provider.** FSD의 app 레이어와 Next `app/`을 같은 곳으로 써요. 라우트 파일은 widget 조합만 해요.

**다시 검토할 신호**: 슬라이스 4–5개를 만든 뒤에도 위치 논쟁이 자주 생기거나 파일 하나짜리 슬라이스가 대부분이면, 도메인 폴더 구조(`domains/<x>/{components,hooks,api}` + `shared`)로 단순화를 검토해요. 대시보드·매출 슬라이스 뒤에 한 번 점검해요.
