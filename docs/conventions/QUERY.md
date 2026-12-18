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

- 컴포넌트는 `useQuery(salesQueries.list(params))`로 써요. 문자열 키를 컴포넌트에 쓰지 않아요.
- 키는 [ARCHITECTURE 5.1](../architecture/ARCHITECTURE.md) 표 그대로예요. 항상 도메인 이름(`all`)으로 시작해서 넓은 prefix부터 이어요. 키에 들어가는 값은 `queryFn`이 쓰는 값 전부예요.
- 데이터 모양 바꾸기·일부만 쓰기는 `select`로 해요. 컴포넌트에서 매번 변환하지 않아요.
- 같은 데이터를 여러 컴포넌트가 쓰면 각자 같은 `queryOptions`로 부르세요. props로 내려보내지 않아요.
- `enabled`는 매개변수가 아직 없을 때만 (`enabled: Boolean(id)`).
- 날짜를 바꾸는 화면(매출 목록 날짜 이동)은 `placeholderData: keepPreviousData`로 깜빡임을 막아요.
- `useQueries`·`useSuspenseQuery`·`useInfiniteQuery`는 M1에서 쓰지 않아요. 필요하면 PR로 논의해요.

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
export function useAdjustStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adjustStock,
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: inventoryKeys.all }); // 1. 진행 중인 조회 취소
      const previous = queryClient.getQueriesData<InventoryItemList>({
        queryKey: inventoryKeys.all,
      }); // 2. 스냅샷
      queryClient.setQueriesData<InventoryItemList>(
        { queryKey: inventoryKeys.all },
        (old) => old && applyAdjust(old, input),
      ); // 3. 즉시 반영
      return { previous };
    },
    onError: (error, _input, context) => {
      context?.previous.forEach(([key, data]) => queryClient.setQueryData(key, data)); // 4. 롤백
      showErrorToast(error);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: inventoryKeys.all }), // 5. 성공·실패 모두 서버 값으로 맞춤
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["activities"] }),
      ]),
  });
}
```

- 5단계(취소 → 스냅샷 → 반영 → 롤백 → `onSettled` 무효화)를 빠뜨리지 않아요.
- 캐시를 바꾸는 계산(`applyAdjust`)은 `model/`의 순수 함수로 빼고 테스트해요. 금액·수량 계산은 [DOMAIN](DOMAIN.md) 규칙(정수 원, 정수 hundredths)을 따라요.
- 실패하면 롤백 + 오류 토스트. 사용자가 입력한 값을 조용히 버리지 않아요.
- 같은 항목을 빠르게 여러 번 바꾸는 경우(재고 연속 탭)는 `scope: { id: \`stock-${itemId}\` }`로 순서대로 보내요.
- 새 항목 **생성**은 낙관적으로 하지 않아요 (서버가 `id`를 정해요). 저장 버튼 로딩으로 충분해요.
- 테스트: 성공 시 값, 실패 시 롤백, `onSettled` 무효화를 MSW `?__error=`로 확인해요.

## 5. 오류·재시도

- 쿼리 오류는 컴포넌트에서 `ErrorState` + `refetch` ([COMPONENTS](COMPONENTS.md)). `throwOnError`는 쓰지 않아요.
- 4xx는 재시도하지 않아요. 기본값은 `providers.tsx`에 있고 컴포넌트에서 덮어쓰지 않아요.
- `UNAUTHORIZED`는 컴포넌트에서 처리하지 않아요. 세션 가드가 `/login`으로 보내요 ([RENDERING](RENDERING.md#4-인증-가드)).
