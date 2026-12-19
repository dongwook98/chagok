# 도메인 정확성

차곡은 돈과 날짜를 다루는 앱이라 "대충 맞는" 코드가 곧 버그예요. 아래는 이미 결정된 규칙이에요. 근거 문서: [DATA-MODEL](../architecture/DATA-MODEL.md) · [API-SPEC](../api/API-SPEC.md) · [UX-WRITING](../UX-WRITING.md) · [GLOSSARY](../GLOSSARY.md).

> 날짜·수량 함수(`packages/domain/src/date.ts`, `quantity.ts`)는 `@chagok/domain`에 있고 UI는 `@/shared/lib`로 가져와요. `shared/lib/money`는 **아직 없어요.** 해당 기능을 처음 만드는 도메인 작업에서 같이 추가하고 테스트를 붙여요.

## 1. 영업일은 KST 문자열이에요

`new Date().toISOString().slice(0, 10)`은 **UTC 날짜**예요. 한국 시간 00:00~09:00에는 어제 날짜가 나와서, 새벽에 입력한 매출이 어제로 저장돼요.

```ts
// ❌ 00:00~09:00 KST에 어제가 나와요
const today = new Date().toISOString().slice(0, 10);
// ❌ 브라우저 로컬 시간대에 의존해요 (해외 접속, 테스트 서버 UTC)
const today = new Date().toLocaleDateString("sv-SE");

// ✅ @chagok/domain (@/shared/lib로 가져와요) — packages/domain/src/date.ts
const today = todayKst(); // "2026-12-18"
```

`todayKst`·`addDays` 같은 date 헬퍼만 써요. 영업일(`IsoDate`)에 `Date` 산술을 직접 하지 않아요.

| 헬퍼                                 | 역할                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `todayKst(now?: Date)`               | KST 오늘. `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" })`로 연·월·일을 읽어요                |
| `addDays(date, n)`                   | 달력 날짜 ± n일. 시각 없이 UTC 자정 기준으로 계산해서 시간대 영향이 없어요                              |
| `monthStart(date)`                   | `"2026-12-18"` → `"2026-12-01"` (월 누적 범위의 시작)                                                   |
| `formatKoreanDate(date, now?)`       | `"12월 18일 (금)"`. 요일은 손으로 쓰지 말고 이 함수에서만 만들어요                                      |
| `formatShortDate(date)`              | `"2026-12-08"` → `"12/8"` (차트 축 라벨)                                                                |
| `formatRelativeTime(timestamp, now)` | UX-WRITING 2의 상대 시간 (`방금 전` `N분 전` `오후 2:12` `어제 오후 2:12` `12월 17일`). 날짜 경계는 KST |
| `dayOfWeek(date)`                    | 0(일)~6(토)                                                                                             |

- `now`를 인자로 받는 건 **테스트에서 시각을 고정**하기 위해서예요. 컴포넌트에서 `new Date()`를 직접 만들지 않아요.
- 테스트 필수 케이스: `2026-12-17T15:30:00Z`(= KST 12-18 00:30)는 `"2026-12-18"`, 월말·연말 `addDays`.
- 타임스탬프(`createdAt`)는 UTC ISO 그대로 받아서 표시할 때만 KST로 바꿔요.

## 2. 자정을 넘겨도 "오늘"이 맞아야 해요

사장님은 탭을 열어 둔 채 영업을 마쳐요. 자정이 지나도 화면의 "오늘"이 어제에 머물면 다음 날 첫 입력이 어제로 들어가요.

- `shared/lib/useBusinessDate()` 훅이 오늘을 돌려주고, **다음 KST 자정에 `setTimeout`으로** 다시 계산해요. 탭이 백그라운드면 타이머가 늦어질 수 있어서 `visibilitychange`(보이게 될 때)에도 다시 계산해요.
- KST는 일광절약이 없어서 자정까지 남은 시간은 `86_400_000 - ((now + 9h) % 86_400_000)`ms예요.
- 쿼리 키에 날짜가 들어가요 (`['dashboard', date, { range }]`, `['closings', date]`). 날짜가 바뀌면 **새 쿼리가 자동으로 만들어지니** 따로 invalidate하지 않아요.
- 웹은 `date` 파라미터를 **항상 명시해서** 보내요 (ARCHITECTURE 9절의 "생략하면 서버 오늘"은 직접 호출·테스트용 기본값이에요). 그래야 자정 전환이 키로 표현돼요.
- Zustand에 "오늘"을 저장하지 않아요. 날짜 필터 스토어에는 **사용자가 고른 날짜**만 두고, 고르지 않았으면 `null`로 두어 `useBusinessDate()`로 대체해요.

```ts
// ✅ 선택 날짜가 없으면 오늘
const businessDate = useBusinessDate();
const selected = useDateFilterStore((s) => s.date); // IsoDate | null
const date = selected ?? businessDate;
```

## 3. 금액은 정수 원이에요

- 타입은 `Won`(`WonSchema` = 0 이상 정수, 최대 9,999,999,999). `Float`·소수·`toFixed`를 쓰지 않아요.
- **입력은 문자열로 시작해요.** 키패드·`MoneyField`의 숫자 문자열은 폼 경계에서 `parseWon(text): Won | null`(`shared/lib/money`)로 바꿔서 폼 상태에는 `number`만 넣어요. 쉼표는 지우고, 소수점·음수·10자리 초과·빈 문자열은 `null`이에요.
- 표시는 `formatWon`(`482,000원`) / `formatSignedWon`(`+52,000원`)만 써요. `toLocaleString()`을 직접 부르지 않아요.

```ts
// ❌ "12,000원"을 Number()하면 NaN, "1.5"는 통과해요
const amount = Number(text);
// ✅
const amount = parseWon(text); // null이면 필드 오류 (VAL.sale.amount.min / max)
```

- **합계는 서버(MSW) 응답을 그대로 보여줘요.** 일 합계·월 누적·결제수단별 합계·`cashExpected`·`cashDiff`를 화면에서 다시 더하지 않아요. 화면마다 값이 어긋나는 가장 흔한 원인이에요.
- 예외는 **열려 있는 폼 안의 실시간 미리보기**뿐이에요 (매출 합계, 마감의 `cashExpected = startingCash + salesByMethod.cash`, `cashDiff`). 이 값은 저장되는 값이 아니라 "입력 중 미리보기"라는 걸 코드 이름(`previewTotal`)과 주석으로 드러내요.

## 4. 재고 수량은 소수 둘째 자리까지예요

`0.1 + 0.2 === 0.30000000000000004`라서 수량을 `number`로 더하고 빼면 `조정 후 0.30000000000000004kg`이 나와요.

- **산술은 100배 한 정수(centi)로 해요.** `packages/domain/src/quantity.ts`의 `toCenti`(`Math.round(q * 100)`), `fromCenti`(`c / 100`), `addQuantity(a, b)`(= `fromCenti(toCenti(a) + toCenti(b))`)만 써요. 조정 후 수량·재고 부족 판정(`quantity < minQuantity`)도 이 헬퍼 위에서 해요.
- **검증은 contracts에서 `.multipleOf(0.01)`로 충분해요.** 설치된 zod 4.6.7은 부동소수 오차를 허용 범위(`4 * Number.EPSILON`)로 보정해서 `0.00`~`10000.00`의 모든 2자리 값을 통과시키고 `1.234`는 거절해요 (직접 확인). 반대로 순정 `x % 0.01 === 0`은 `1.15`에서 실패하니 쓰지 않아요.
- 단, `multipleOf`는 `0.1 + 0.2` 같은 **계산 결과도 통과**시켜요. 계산 결과는 항상 `fromCenti(toCenti(x))`로 정규화한 뒤 저장·표시해요.
- 표시는 `new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 })` + 단위 라벨(`개`/`kg`/`L`)이에요. 단위 문자열을 컴포넌트에 쓰지 않고 contracts 상수에서 가져와요.
- 수량은 0 미만이 될 수 없어요. UI는 현재 수량이 줄일 양보다 작으면 "−"를 비활성화하지만, **서버의 `INSUFFICIENT_STOCK`도 항상 처리**해요 (낙관적 갱신 롤백 + `ERR.INSUFFICIENT_STOCK`). 다른 기기·탭에서 먼저 줄였을 수 있어요.

## 5. 마감한 날은 두 겹으로 막아요

| 겹       | 동작                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------- |
| UI       | 대상 날짜의 `['closings', date]`가 `closed`이면 추가·수정·삭제를 비활성화하고 "마감했어요" 배지 + `ERR.DAY_CLOSED` 안내 |
| mutation | 서버가 `DAY_CLOSED`(409)를 돌려줘도 **같은 상태로 전환**해요. 다른 탭·기기에서 먼저 마감했을 수 있어요                  |

`DAY_CLOSED`를 받으면: ① 폼 안 알림(`warning-tint`) 표시, 시트는 유지, 입력값 보존 ② `closingKeys.all`과 해당 목록을 invalidate해서 UI 겹이 최신 상태를 보게 해요. 토스트만 띄우고 끝내지 않아요. 상세는 [SALES](../screens/SALES.md#4-상태) · [QUICK-ENTRY](../screens/QUICK-ENTRY.md#5-상태).

## 6. 라벨·문구는 상수에서만 가져와요

- 결제수단·단위·업종 라벨은 contracts 상수(`PAYMENT_METHOD_LABELS` 등)에서, 화면 문구는 UX-WRITING 키를 옮긴 `shared/config/copy.ts`에서 가져와요. 컴포넌트에 `"카드"`, `"저장했어요"`를 직접 쓰지 않아요.
- 새 라벨이 필요하면 contracts에 `Record<EnumType, string>`으로 추가해요. 키가 enum 전체를 덮지 않으면 `tsc`가 알려줘요.

```tsx
// ❌ 결제수단이 늘면 조용히 빠져요
{
  method === "card" ? "카드" : "현금";
}
// ✅ Record<PaymentMethod, string>이라 새 값이 생기면 컴파일 오류
{
  PAYMENT_METHOD_LABELS[method];
}
```

## 7. "어제보다 …" 비교 문구는 함수 하나예요

`domains/sales/model`의 `getSalesComparison({ today, diff })`가 `CMP.*` 6가지를 모두 맡아요. 어제 매출 = `today - diff`예요. 규칙 순서는 [DASHBOARD 4절](../screens/DASHBOARD.md)을 그대로 따라요.

| 순서 | 조건                 | 키                    | 결과                                          |
| ---- | -------------------- | --------------------- | --------------------------------------------- |
| 1    | 오늘 0, 어제 0       | `CMP.none`            | 아직 오늘 매출이 없어요                       |
| 2    | 오늘 0, 어제 > 0     | `CMP.noToday`         | 아직 오늘 매출이 없어요. 어제는 …원 벌었어요  |
| 3    | 어제 0, 오늘 > 0     | `CMP.noYesterday`     | 어제는 매출 기록이 없어요                     |
| 4~6  | diff > 0 / < 0 / = 0 | `more` `less` `equal` | 더 벌었어요 / 적게 벌었어요 / 똑같이 벌었어요 |

- 반환값은 `{ key, text, tone }` 같은 **데이터**예요. 아이콘·색 선택은 호출하는 컴포넌트가 해요.
- `less`는 경고색을 쓰지 않아요 (`text-sub`). 지출처럼 부정 색으로 읽히면 안 돼요.
- 테스트는 6가지 + 경계(오늘 0원/어제 0원)를 표로 써요.
