# TanStack Query 규칙

일반 원칙(키 팩토리, `queryOptions`, 상태 처리)은 `react-query` 스킬(TkDodo 기반)을 따라요. 여기는 차곡의 **위치·키·무효화·낙관적 업데이트** 결정이에요. 기본값 함정은 [PITFALLS](PITFALLS.md)에 있어요.

## 1. 파일과 이름

| 무엇                         | 위치                             | 이름                        |
| ---------------------------- | -------------------------------- | --------------------------- |
| `QueryClient` 기본값         | `app/providers.tsx` 한 곳        |                             |
| fetch 클라이언트, `ApiError` | `shared/api`                     | `apiFetch`                  |
| 키 + `queryOptions`          | `domains/<x>/api/<x>.queries.ts` | `salesKeys`, `salesQueries` |
| mutation 훅                  | `domains/<x>/api/use-<동작>.ts`  | `useAddSale`, `useCloseDay` |

```ts
export const salesKeys = {
  all: ["sales"] as const,
  list: (params: SalesListParams) => [...salesKeys.all, params] as const, // ['sales', { from, to }]
  summary: (date: IsoDate) => [...salesKeys.all, "summary", date] as const,
};

export const salesQueries = {
  list: (params: SalesListParams) =>
    queryOptions({ queryKey: salesKeys.list(params), queryFn: () => fetchSales(params) }),
};
```

## 2. 조회

- 화면 데이터는 **`useSuspenseQuery(salesQueries.list(params))`** 로 읽고, 로딩·에러는 `AsyncBoundary`가 맡아요 ([COMPONENTS 4](COMPONENTS.md#4-상태-4종)). 문자열 키를 컴포넌트에 쓰지 않아요.
- `useQuery`는 두 곳에만 써요: 세션 확인(`['auth','me']`, [RENDERING 4](RENDERING.md#4-인증-가드))와 값이 없어도 화면이 그려지는 보조 조회(예: 입력 시트의 카테고리 목록 — 키패드는 바로 써야 해요).
- 화면의 Suspense 쿼리는 `page.tsx`에서 prefetch해요 ([RENDERING 1](RENDERING.md#1-라우트별-방식)). prefetch한 쿼리는 서버 값으로 시작해서 브라우저가 다시 요청하지 않아요 (`staleTime` 안에서).
- 키는 [ARCHITECTURE 5.1](../architecture/ARCHITECTURE.md) 표 그대로예요. 항상 도메인 이름(`all`)으로 시작해서 넓은 prefix부터 이어요. 키에 들어가는 값은 `queryFn`이 쓰는 값 전부예요.
- 데이터 모양 바꾸기·일부만 쓰기는 `select`로 해요. 컴포넌트에서 매번 변환하지 않아요.
- 같은 데이터를 여러 컴포넌트가 쓰면 각자 같은 `queryOptions`로 부르세요. props로 내려보내지 않아요.
- `useSuspenseQuery`에는 `enabled`가 없어요. 매개변수가 아직 없으면 그 섹션을 렌더하지 않아요 (`{id && <Detail id={id} />}`).
- 한 컴포넌트에서 여러 쿼리는 `useSuspenseQueries`로 병렬로 불러요.
- **키 값이 바뀌는 화면**(날짜 이동, 7일/30일, 필터)은 `useDeferredValue`로 이전 화면을 유지해요. 값이 Zustand·URL 어디서 오든 같아요 (`keepPreviousData`는 Suspense 쿼리에서 쓸 수 없어요).

```tsx
const range = useDashboardRange();
const deferredRange = useDeferredValue(range);
const isStale = range !== deferredRange;
const { data } = useSuspenseQuery(dashboardQueries.detail(date, deferredRange));
return (
  <section aria-busy={isStale} className={cn(isStale && "opacity-60")}>
    …
  </section>
);
```

- `useInfiniteQuery`는 M1에서 쓰지 않아요. 필요하면 PR로 논의해요.

## 3. mutation

- mutation 훅은 도메인 `api/`에 두고, 성공 시 [ARCHITECTURE 5.2](../architecture/ARCHITECTURE.md) 표의 키를 무효화해요.
- 무효화는 **넓은 prefix**로 해요 (`salesKeys.all`). 목록·요약을 하나씩 찾지 않아요.
- 다른 도메인 키는 그 도메인 `index.ts`의 `xxxKeys`로 가져와요 (허용 방향일 때만). 매출·지출 입력은 항상 `["dashboard"]`도 무효화해요.
- `onSuccess`에서 `invalidateQueries`를 **return**해서 무효화가 끝난 뒤 `isPending`이 풀리게 해요.
- 화면별 후처리(시트 닫기, 이동)는 `mutate(input, { onSuccess })`로 호출하는 쪽이 붙여요. 공통 토스트는 훅 안에서 해요.
- `DAY_CLOSED` 등 도메인 오류는 `onError`에서 `ApiError.code`로 분기해 문구를 보여줘요 ([INPUT-UX](INPUT-UX.md)).

## 4. 낙관적 업데이트

**써도 돼요.** 사용자가 결과를 바로 확인하는 동작(재고 +/−, 매출·지출 행 삭제, 카테고리 이름 변경 등)에서 응답을 기다리지 않게 해요.

**쓰지 않는 곳 — 서버가 계산하는 값**: 대시보드 합계·추이, 월 누적, 마감의 `cashExpected`·차액, 운영 기록. 이 값은 낙관적으로 고치지 않고 **무효화만** 해요. 클라이언트에서 다시 계산하면 서버와 어긋나요.

방법은 하나로 정해요 (캐시 조작 방식).

```ts
export function useAdjustStock(itemId: string) {
  const queryClient = useQueryClient();
  const mutationKey = ["stock-adjust", itemId] as const;
  return useMutation({
    mutationKey,
    scope: { id: `stock-${itemId}` }, // 서버에는 순서대로 보내요 (onMutate는 바로 실행돼요)
    mutationFn: ({ delta }: { delta: number }) => adjustStock(itemId, delta),
    onMutate: async ({ delta }) => {
      await queryClient.cancelQueries({ queryKey: inventoryKeys.all }); // 1. 진행 중인 조회 취소
      applyToCaches(queryClient, itemId, delta); // 2. 즉시 반영 (순수 함수 applyAdjust)
    },
    onError: (error, { delta }) => {
      applyToCaches(queryClient, itemId, -delta); // 3. 이 탭의 delta만 되돌려요 (스냅샷 전체 복원 금지)
      showErrorToast(error);
    },
    onSettled: () => {
      // 4. 줄 선 탭이 남아 있으면 건너뛰어요. 서버의 중간 값이 뒤 탭의 낙관적 값을 덮어쓰지 않게
      if (queryClient.isMutating({ mutationKey }) > 1) return; // 자기 자신 포함
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: inventoryKeys.all }), // 5. 마지막에 서버 값으로 맞춤
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
      ]);
    },
  });
}
```

- 단계(취소 → 반영 → 실패 시 되돌리기 → 마지막 요청에서 `onSettled` 무효화)를 빠뜨리지 않아요. 같은 항목에 요청이 하나뿐이면 스냅샷을 떠서 통째로 복원해도 되지만, **연속 탭이 가능한 곳은 스냅샷 복원 대신 자기 변경분만 되돌려요** (앞 탭의 롤백이 뒤 탭의 낙관적 값까지 지우기 때문이에요).
- 캐시를 바꾸는 계산(`applyAdjust`)은 `model/`의 순수 함수로 빼고 테스트해요. 금액·수량 계산은 [DOMAIN](DOMAIN.md) 규칙(정수 원, 정수 hundredths)을 따라요.
- 실패하면 롤백 + 오류 토스트. 사용자가 입력한 값을 조용히 버리지 않아요.
- 같은 항목을 빠르게 여러 번 바꾸는 경우(재고 연속 탭)는 `scope: { id: \`stock-${itemId}\` }`로 서버에 순서대로 보내고, 위처럼 `mutationKey` 개수로 마지막 요청에서만 무효화해요.
- 파라미터가 다른 목록 캐시(예: `lowStock: true`)는 `getQueriesData`로 키마다 돌며 반영해요. 조건에서 빠지는 항목은 목록에서 빼고, 새로 들어올 항목은 재조회에 맡겨요.
- 새 항목 **생성**은 낙관적으로 하지 않아요 (서버가 `id`를 정해요). 저장 버튼 로딩으로 충분해요.
- 테스트: 성공 시 값, 실패 시 롤백, `onSettled` 무효화를 MSW `?__error=`로 확인해요.

## 5. 오류·재시도

- 쿼리 오류는 `useSuspenseQuery`가 던지고 `AsyncBoundary`의 `ErrorState`가 받아요. "다시 시도"는 경계 리셋 + 재조회예요. 이미 데이터가 있는 상태에서 백그라운드 갱신이 실패하면 던지지 않고 기존 값을 계속 보여줘요.
- mutation 오류는 던지지 않아요 (`throwOnError` 기본값 그대로). `onError`에서 문구로 처리해요.
- 4xx는 재시도하지 않아요. 기본값은 `providers.tsx`에 있고 컴포넌트에서 덮어쓰지 않아요.
- `UNAUTHORIZED`는 컴포넌트에서 처리하지 않아요. `proxy.ts`·세션 확인이 `/login`으로 보내요 ([RENDERING](RENDERING.md#4-인증-가드)).
