# 상태 규칙

값 하나를 어디에 둘지 고르는 표예요. **같은 값을 두 곳에 두지 않는 것**이 제일 중요해요.

## 1. 어디에 두나

위에서부터 처음 "예"인 곳이에요.

| 질문                                             | 둘 곳                             | 예                                                |
| ------------------------------------------------ | --------------------------------- | ------------------------------------------------- |
| 다른 값에서 계산할 수 있나?                      | **저장하지 않아요.** 렌더 중 계산 | 오늘 합계, 차액, 재고 부족 여부, 필터된 목록      |
| 서버에 있는 데이터인가?                          | TanStack Query 캐시               | 매출 목록, 매장 정보, 마감 상태                   |
| 새로고침·링크 공유 후에도 남아야 하나?           | URL (`searchParams`)              | 매출 화면의 날짜·결제수단 필터, 기간 탭(7일/30일) |
| 폼에 입력 중인 값인가?                           | React Hook Form                   | 금액, 메모, 결제수단                              |
| 떨어진 컴포넌트 둘 이상이 같이 쓰는 UI 상태인가? | Zustand (`domains/<x>/model`)     | ＋입력 시트 열림·종류, 사이드바 접힘              |
| 그 외                                            | `useState` (가장 가까운 컴포넌트) | 드롭다운 열림, 펼친 행, 확인 다이얼로그 열림      |

## 2. 규칙

- **서버 데이터를 `useState`·Zustand에 복사하지 않아요.** 수정 폼의 초기값은 `defaultValues`로 넘기고, 그 뒤로는 폼이 소유해요.
- **파생 값에 `useEffect` + `setState`를 쓰지 않아요.** 비싸면 `useMemo`, 쿼리 데이터에서 나오면 `select`.
- **"오늘"(영업일)은 상태로 저장하지 않아요.** `useBusinessDate()`로 읽어요 (자정이 지나면 바뀌어야 해요).
- 상태는 **쓰는 곳 중 가장 가까운 공통 부모**에 둬요. 필요해지기 전에 위로 올리지 않아요.
- props로 바뀌는 값을 초기화하려면 `useEffect` 대신 `key`를 바꿔요 (`<EditSaleForm key={sale.id} />`).
- 불리언 여러 개로 하나의 흐름을 표현하지 않아요 (`isSaving && !isError`). 유니온 하나로 (`status: "idle" | "saving" | "error"`).

## 3. URL 상태

- 필터·기간·탭처럼 "이 화면을 이 조건으로 다시 보고 싶은" 값은 URL에 둬요.
- 읽기는 `useSearchParams`, 쓰기는 `router.replace` (뒤로 가기 기록을 쌓지 않아요). 값 검증은 contracts 스키마로 `safeParse`, 실패하면 기본값.
- 날짜 파라미터는 `YYYY-MM-DD` (KST 영업일) 그대로 써요.

## 4. Zustand

- UI 상태만 넣어요. 서버 데이터·폼 값·파생 값·"오늘"은 넣지 않아요. `persist`는 쓰지 않아요.
- 스토어 하나 = 기능 하나. 앱 전체 스토어를 만들지 않아요.
- 위치는 그 UI를 가진 도메인의 `model/<name>.store.ts`, 공개는 훅만 (`useQuickEntryStore`).
- **selector로 구독해요** (`useQuickEntryStore((s) => s.isOpen)`). 여러 값은 `useShallow`. 스토어 전체를 구조분해하지 않아요.
- 동작은 스토어 안 action으로 (`open(kind)`, `close()`). 컴포넌트에서 `setState`를 직접 부르지 않아요.

## 5. 금지 예

```tsx
// ❌ 서버 데이터 복사 + 파생 값 effect
const [sales, setSales] = useState<SalesEntry[]>([]);
useEffect(() => setSales(data?.items ?? []), [data]);
const [total, setTotal] = useState(0);
useEffect(() => setTotal(sum(sales)), [sales]);

// ✅
const { data } = useQuery(salesQueries.list(date));
const total = data ? sumWon(data.items) : 0;
```
