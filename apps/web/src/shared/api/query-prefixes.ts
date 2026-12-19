import type { QueryClient, QueryKey } from "@tanstack/react-query";

/**
 * 도메인 api가 다른 도메인의 쿼리를 무효화할 때 쓰는 **리터럴 키 prefix** (ARCHITECTURE 5.1·5.2).
 * 이유: 대시보드 키(`dashboardKeys`)를 가져오려면 `sales`·`expenses`·`inventory`가 `dashboard`를 import해야 하는데,
 * 허용 방향은 그 반대(dashboard → sales …)예요. 운영 기록(`activities`)은 api 세그먼트가 아직 없어요.
 * 그래서 공통 상위인 `shared/api`에 prefix만 두고, `dashboardKeys.all`과 같은 값인지는 dashboard 쪽 테스트가 지켜요.
 */
export const DASHBOARD_QUERY_KEY = ["dashboard"] as const;
export const ACTIVITIES_QUERY_KEY = ["activities"] as const;

/** 여러 prefix를 한꺼번에 무효화하고 모두 끝나면 resolve해요. `onSuccess`에서 return하면 `isPending`이 그때 풀려요 */
export function invalidateKeys(queryClient: QueryClient, keys: readonly QueryKey[]): Promise<void> {
  return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey }))).then(
    () => undefined,
  );
}

/**
 * 매출·지출 쿼리 prefix (`salesKeys.all`, `expensesKeys.all`과 같은 값). 마감·재오픈이 무효화할 때 써요 —
 * closing은 sales·expenses를 import할 수 없어요(허용 방향은 그 반대). 같은 값인지는 sales·expenses 쪽 테스트가 지켜요.
 */
export const SALES_QUERY_KEY = ["sales"] as const;
export const EXPENSES_QUERY_KEY = ["expenses"] as const;

/** 매장 설정(기본 시작 시재)이 바뀌면 마감 미리보기가 달라져요. `closingKeys.all`과 같은 값인지는 closing 쪽 테스트가 지켜요 */
export const CLOSINGS_QUERY_KEY = ["closings"] as const;

/** 세션(`/auth/me`)이 매장 이름·업종을 같이 담아서, 매장 정보가 바뀌면 같이 무효화해요. `authKeys.me`와 같은 값인지는 auth 쪽 테스트가 지켜요 */
export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;
