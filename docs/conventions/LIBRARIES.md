# 라이브러리 컨벤션

각 라이브러리는 **역할 · 하는 것 · 하지 않는 것 · 예시 · 파일 위치** 순서로 적어요. 버전은 `apps/web/package.json` 기준이고, 예시는 설치된 버전(아래)의 API로 확인했어요.

| 라이브러리                                | 버전       |
| ----------------------------------------- | ---------- |
| `@tanstack/react-query`                   | 5.108      |
| `zustand`                                 | 5.1        |
| `react-hook-form` / `@hookform/resolvers` | 7.93 / 7.0 |
| `zod`                                     | 4.6        |
| `msw`                                     | 2.15       |
| `tailwindcss`                             | 4.3        |
| `lucide-react`                            | 1.94       |

새 라이브러리를 추가하려면 PR에서 이유를 설명해요. Node 20.10에서 설치 가능한지 `engines`를 확인해요 ([CONTRIBUTING 환경 메모](../CONTRIBUTING.md#환경-메모)).

## TanStack Query

- **역할**: 서버 데이터의 조회·캐시·변경.
- **하는 것**: 모든 서버 데이터 조회(`useQuery`)와 변경(`useMutation`), 로딩·에러 상태, 캐시 무효화.
- **하지 않는 것**: UI 상태 저장(→ Zustand), 폼 값 저장(→ React Hook Form), `useEffect` 안에서 직접 `fetch`, 낙관적 업데이트(M1에서는 쓰지 않아요).

### 파일 위치

| 무엇                            | 위치                               |
| ------------------------------- | ---------------------------------- |
| `QueryClient` 생성·Provider     | `app/providers.tsx`                |
| fetch 클라이언트, `ApiError`    | `shared/api`                       |
| 조회 `queryOptions` 팩토리 + 키 | `entities/<x>/api/<x>.queries.ts`  |
| mutation 훅                     | `features/<x>/api/use-<action>.ts` |

### 쿼리 키 팩토리

- 키는 [ARCHITECTURE 5.1](../architecture/ARCHITECTURE.md)의 표를 그대로 따르고, 리소스마다 `xxxKeys` 객체로 만들어요. 문자열 키를 컴포넌트에 직접 쓰지 않아요.
- 모양: `xxxKeys.all` / `xxxKeys.list(params)` / `xxxKeys.detail(id)`. 앞쪽이 넓은 범위가 되게 배열을 이어요 (`all`로 prefix 무효화가 가능해요).

```ts
// entities/sale/api/sale.queries.ts
import { queryOptions } from "@tanstack/react-query";

import type { IsoDate } from "@chagok/contracts";

import { fetchSales, fetchSalesSummary } from "@/shared/api";

export const saleKeys = {
  all: ["sales"] as const,
  list: (params: { from: IsoDate; to: IsoDate }) => [...saleKeys.all, params] as const,
  summary: (date: IsoDate) => [...saleKeys.all, "summary", date] as const,
};

export const saleQueries = {
  list: (params: { from: IsoDate; to: IsoDate }) =>
    queryOptions({
      queryKey: saleKeys.list(params),
      queryFn: () => fetchSales(params),
    }),
  summary: (date: IsoDate) =>
    queryOptions({
      queryKey: saleKeys.summary(date),
      queryFn: () => fetchSalesSummary(date),
    }),
};

// 사용: const { data } = useQuery(saleQueries.list({ from, to }));
```

### 기본 설정

- `QueryClient` 기본값은 `app/providers.tsx` **한 곳**에서 정해요.
  - `staleTime`: **30초** (화면 전환마다 재요청하지 않되, 입력 직후에는 invalidate로 새로고침해요)
  - `retry`: 조회 1회. mutation은 재시도하지 않아요
  - `refetchOnWindowFocus`: 기본값(켬) 유지
- 쿼리마다 `staleTime`을 흩뿌리지 않아요. 예외가 필요하면 해당 `queryOptions`에 이유와 함께 적어요.

### mutation과 무효화

- mutation 훅은 `features/<x>/api`에 둬요. 성공 시 **영향받는 쿼리를 invalidate**해요. 어떤 mutation이 무엇을 무효화하는지는 [ARCHITECTURE 5.2 표](../architecture/ARCHITECTURE.md)가 기준이에요. 표를 바꾸면 코드를 같이 바꿔요.
- invalidate는 `xxxKeys.all`(prefix) 단위로 해요. 키를 문자열로 새로 만들지 않아요.
- 무효화하는 쿼리가 다른 엔티티의 것이면 그 엔티티의 **공개 API**(`index.ts`)로 `xxxKeys`를 가져와요.

```ts
// features/add-sale/api/use-create-sale.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { CreateSalesEntryInput } from "@chagok/contracts";

import { activityKeys } from "@/entities/activity";
import { closingKeys } from "@/entities/closing";
import { saleKeys } from "@/entities/sale";
import { createSale } from "@/shared/api";

// 무효화 대상은 ARCHITECTURE 5.2 표를 따라요 (대시보드 키 위치는 대시보드 슬라이스에서 정해요)
export function useCreateSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSalesEntryInput) => createSale(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: saleKeys.all }),
        queryClient.invalidateQueries({ queryKey: closingKeys.all }),
        queryClient.invalidateQueries({ queryKey: activityKeys.all }),
      ]);
    },
  });
}
```

### 그 밖의 규칙

- 오류는 `ApiError`로 와요 (fetch 클라이언트가 변환). 타입 지정: `useQuery<Data, ApiError>`는 쓰지 않고, 컴포넌트에서 `error instanceof ApiError`로 좁혀요. (또는 전역 `Register`로 기본 에러 타입을 한 번에 지정해요)
- 파생 값은 `select`로 계산해요 (예: 합계). `useEffect`로 state에 복사하지 않아요.
- 로딩·에러·빈 상태 처리는 [COMPONENTS.md 6절](COMPONENTS.md#6-상태-로딩빈에러).
- 쿼리 훅을 `entities`에, mutation을 `features`에 두는 이유: entities는 "무엇을 보여주나", features는 "사용자가 무엇을 하나"예요.

## Zustand

- **역할**: **UI 상태** 저장소.
- **하는 것**: 입력 시트 열림/종류, 사이드바 접힘, 선택 날짜·범위 필터처럼 화면에서만 의미 있는 값.
- **하지 않는 것**: 서버 데이터 저장(→ TanStack Query), 폼 입력값(→ RHF), `persist` 미들웨어(M1에서는 쓰지 않아요), 파생 값 저장(렌더 중 계산).

### 파일 위치

`features/<x>/model/<name>.store.ts` 또는 `widgets/<x>/model/<name>.store.ts`. 스토어는 그 UI를 소유한 슬라이스 안에 두고 `index.ts`로 훅만 내보내요. 같은 레이어의 다른 슬라이스끼리는 import할 수 없으므로(예: `app-shell`의 ＋ 버튼이 `quick-entry-sheet`를 직접 못 열어요), 둘이 함께 쓰는 UI 상태는 한 단계 아래 레이어(`features/<x>/model`)에 두거나 상위(`app`)에서 props로 연결해요.

### 예시

```ts
// widgets/quick-entry-sheet/model/quick-entry.store.ts
import { create } from "zustand";

type EntryType = "sale" | "expense" | "stock";

type QuickEntryState = {
  isOpen: boolean;
  type: EntryType;
  open: (type?: EntryType) => void;
  close: () => void;
};

export const useQuickEntryStore = create<QuickEntryState>()((set) => ({
  isOpen: false,
  type: "sale",
  open: (type = "sale") => set({ isOpen: true, type }),
  close: () => set({ isOpen: false }),
}));
```

- `create<State>()(...)` 형태(커리)로 써요 (타입 추론 때문에).
- **selector로 구독**해요. 스토어 전체를 구조분해해서 받지 않아요 (불필요한 리렌더).
- 여러 값을 한꺼번에 고르면 `useShallow`(`zustand/react/shallow`)를 써요.

```tsx
// ✅
const isOpen = useQuickEntryStore((s) => s.isOpen);
const { type, close } = useQuickEntryStore(useShallow((s) => ({ type: s.type, close: s.close })));

// ❌ 모든 변경에 리렌더
const { isOpen } = useQuickEntryStore();
```

- 액션은 스토어 안에 두고 컴포넌트에서 `set`을 직접 부르지 않아요.
- 테스트에서 스토어 상태를 초기화하는 방법을 스토어 파일에서 같이 내보내거나, `useStore.setState(initial)`를 써요.

## React Hook Form

- **역할**: 폼 입력 상태와 검증.
- **하는 것**: 입력값·오류·제출 상태 관리. 검증은 **`zodResolver` + contracts 스키마**로 서버와 같은 규칙을 써요.
- **하지 않는 것**: 서버 데이터 보관, 폼 밖 UI 상태, 필드마다 따로 검증 로직 작성.

### 파일 위치

폼은 `features/<action>/ui/<Action>Form.tsx`, 폼 로직 훅은 `features/<action>/model/`.

### 입력 타입 vs 출력 타입

- 스키마의 **입력 타입** `z.input<typeof S>`는 폼 필드 값(`useForm`의 첫 제네릭), **출력 타입** `z.output<typeof S>`(=`z.infer`)는 `onSubmit`으로 받는 값이에요. `useForm<Input, Context, Output>` 세 번째 제네릭이 출력이에요.
- 금액 입력(키패드·텍스트)은 **필드 경계에서 숫자로 바꿔서** 폼 상태에는 `number`를 넣어요. 쉼표·"원" 같은 표시 문자는 `MoneyField`/`NumberKeypad` 안에서만 다뤄요. contracts 스키마에 `z.coerce`를 넣어 서버까지 문자열을 받게 하지 않아요 (서버는 정수만 받아요).

```tsx
// features/add-sale/ui/AddSaleForm.tsx
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";

import { type CreateSalesEntryInput, CreateSalesEntrySchema } from "@chagok/contracts";

import { Button, NumberKeypad } from "@/shared/ui";

import { useCreateSale } from "../api/use-create-sale";

export function AddSaleForm({ onDone }: { onDone: () => void }) {
  const createSale = useCreateSale();
  const { control, handleSubmit, formState } = useForm<
    z.input<typeof CreateSalesEntrySchema>,
    unknown,
    CreateSalesEntryInput
  >({
    resolver: zodResolver(CreateSalesEntrySchema),
    defaultValues: { amount: 0, paymentMethod: "card" },
  });

  const handleValid = (input: CreateSalesEntryInput) =>
    createSale.mutate(input, { onSuccess: onDone });

  return (
    <form onSubmit={handleSubmit(handleValid)}>
      <Controller
        name="amount"
        control={control}
        render={({ field }) => <NumberKeypad value={field.value} onChange={field.onChange} />}
      />
      <Button type="submit" loading={formState.isSubmitting || createSale.isPending}>
        저장하기
      </Button>
    </form>
  );
}
```

### 규칙

- 일반 입력은 `register`, **커스텀 입력(키패드·세그먼트 컨트롤 등)에만 `Controller`** 를 써요.
- 오류 문구는 스키마의 메시지(해요체)가 그대로 나와요. 키는 [UX-WRITING](../UX-WRITING.md)의 `VAL.*`와 맞춰요. 서버 오류(`ApiError`)는 `setError`로 필드에 연결하거나 `ERR.*` 문구로 보여줘요.
- 제출 중에는 버튼에 `loading`을 줘서 중복 제출을 막아요.
- 오류 표시는 입력 아래 텍스트 + `aria-invalid` + `aria-describedby` ([COMPONENTS.md 7절](COMPONENTS.md#7-접근성-체크리스트)).
- 폼 값에서 파생되는 표시는 `watch` 결과로 렌더 중에 계산해요 (`useEffect` 금지).

## Zod

- **역할**: 런타임 검증 + 타입의 원천.
- **하는 것**: 요청·응답·폼의 모양과 규칙 정의, 타입 생성(`z.infer`).
- **하지 않는 것**: web·api 어느 한쪽에서만 쓰는 스키마를 각자 만드는 일. **스키마는 `packages/contracts`에만** 둬요.

### 이름

| 대상      | 규칙                                | 예                      |
| --------- | ----------------------------------- | ----------------------- |
| 스키마    | `XxxSchema`                         | `SaleSchema`            |
| 출력 타입 | `Xxx` (`z.infer`)                   | `Sale`                  |
| 입력 타입 | `CreateXxxInput` / `UpdateXxxInput` | `CreateSalesEntryInput` |

### 규칙

- 응답 파싱은 **`shared/api`의 fetch 클라이언트**에서 해요. 컴포넌트·훅에서 `fetch` 결과에 `as`를 쓰지 않아요. 파싱에 실패하면 `ApiError`로 변환해요.
- 오류 메시지는 **한국어 해요체**예요 (예: "금액은 0원 이상이어야 해요").
- **Zod 4 문법**을 써요.
  - 최상위 포맷 함수: `z.email()` (`z.string().email()`은 deprecated), `z.iso.date()`
  - 메시지는 `error` 파라미터: `z.string().min(1, { error: "이름을 입력해 주세요" })` (문자열 단축도 돼요: `.min(1, "…")`). 동적이면 함수: `{ error: (issue) => … }`
  - `.strict()` 대신 `z.strictObject({...})`, 기본 객체는 모르는 키를 제거해요
  - 오류 가공: `z.flattenError(err)`, `z.treeifyError(err)`
- 숫자 범위는 서버 규칙과 같게 contracts에서 한 번만 정해요 (`WonSchema`는 0 이상 정수).
- 입력·출력이 다른 스키마(`.transform`)는 꼭 필요할 때만 써요. 쓰면 `z.input`/`z.output`을 구분해서 써요.

```ts
// packages/contracts/src/auth.ts
import { z } from "zod";

export const LoginSchema = z.object({
  email: z.email({ error: "이메일 형식을 확인해 주세요" }),
  password: z.string().min(8, { error: "비밀번호는 8자 이상이에요" }),
});
export type LoginInput = z.infer<typeof LoginSchema>;
```

## MSW

- **역할**: M1에서 `/api/v1`을 브라우저 안에서 대신 응답해요 ([ARCHITECTURE 6절](../architecture/ARCHITECTURE.md#6-msw-m1)).
- **하는 것**: 핸들러 + 메모리 DB, contracts로 요청 검증, 서버와 같은 오류 envelope 응답, 테스트에서 네트워크 대체.
- **하지 않는 것**: 프로덕션 번들 포함, 컴포넌트에서 직접 mock 데이터 import, 핸들러에서 contracts 밖의 규칙 새로 만들기.

### 파일 위치

| 무엇           | 위치                                                                              |
| -------------- | --------------------------------------------------------------------------------- |
| 핸들러         | `shared/mocks/handlers/<resource>.ts` (리소스별 파일, `handlers`로 모아 내보내요) |
| 메모리 DB·시드 | `shared/mocks/db.ts`, `shared/mocks/seed.ts`                                      |
| 브라우저 워커  | `shared/mocks/browser.ts` (`setupWorker`)                                         |
| 테스트 서버    | `shared/mocks/server.ts` (`setupServer` from `msw/node`)                          |
| 워커 파일      | `apps/web/public/mockServiceWorker.js` (자동 생성, 수정·포맷하지 않아요)          |

### 규칙

- 핸들러는 `http.get/post/...`와 `HttpResponse`로 써요. (`rest`는 MSW 1 API라 없어요)
- 요청 본문은 **contracts 스키마로 `safeParse`**해서 실패하면 API-SPEC의 오류 envelope(`VALIDATION_ERROR` 등)을 400대로 돌려줘요.
- 지연은 `await delay(300~600)`(ms)으로 줘요. 로딩 상태를 실제로 볼 수 있게 해요. 테스트에서는 지연을 0으로 해요.
- 에러 시뮬레이션: 쿼리 파라미터나 헤더(예: `?simulate=error`)로 제어하고, 기본 동작은 항상 성공이에요. 화면 에러 상태는 이 방법으로 확인해요.
- 상태 변경(POST/PATCH/DELETE)은 메모리 DB를 바꿔서 이후 GET에 반영돼요. DB는 새로고침하면 시드로 돌아가요.
- 개발 환경에서만 켜요 (`isMockingEnabled`).

```ts
// shared/mocks/handlers/sales.ts
import { delay, http, HttpResponse } from "msw";

import { CreateSalesEntrySchema } from "@chagok/contracts";

import { db } from "../db";

export const salesHandlers = [
  http.post("/api/v1/sales", async ({ request }) => {
    await delay(400);
    const parsed = CreateSalesEntrySchema.safeParse(await request.json());
    if (!parsed.success) {
      return HttpResponse.json(
        { error: { code: "VALIDATION_ERROR", message: "입력을 확인해 주세요" } },
        { status: 400 },
      );
    }
    return HttpResponse.json(db.sales.create(parsed.data), { status: 201 });
  }),
];
```

- 테스트에서의 사용은 [TESTING.md](TESTING.md#msw-테스트-서버).

## Tailwind · shadcn

- **역할**: 스타일링(Tailwind 4)과 접근 가능한 기본 컴포넌트 출발점(shadcn).
- **하는 것**: 토큰 클래스로 스타일, 필요한 컴포넌트를 복사해서 차곡 토큰으로 재정의.
- **하지 않는 것**: 임의값 `[...]`, 임의 hex·px, 토큰에 없는 색·간격 추가, 전체 shadcn 컴포넌트 일괄 추가.

### 규칙

- 색·간격·radius는 **토큰 클래스만** 써요 (`bg-primary`, `text-text-sub`, `p-5`, `rounded-card`). 토큰은 `apps/web/src/app/globals.css`의 `@theme`가 기준이에요 ([COLOR-TYPOGRAPHY](../design/COLOR-TYPOGRAPHY.md)).
- **임의값 `w-[37px]`, `bg-[#fff]`는 쓰지 않아요.** 필요하면 토큰을 추가해요 (디자인 문서 → `globals.css` → `tokens.ts` 순서로 같은 PR에서). 허용 예외는 아래뿐이에요.
  - CSS 변수 전달·라이브러리 연동처럼 토큰으로 표현할 수 없는 값 (예: `w-(--radix-popover-trigger-width)`)
  - `calc()`에서 안전 영역을 더하는 경우 (`pb-[calc(env(safe-area-inset-bottom)+0.75rem)]`)
  - 예외는 주석으로 이유를 한 줄 남겨요.
- 클래스 정렬은 **`prettier-plugin-tailwindcss`** 가 해요 (`cn`·`clsx` 호출 안의 문자열도 정렬해요). 손으로 정렬하지 않아요. **(format)** Tailwind 4라서 플러그인이 `globals.css`를 읽어 커스텀 토큰 순서도 알아요 (`.prettierrc.json`의 `tailwindStylesheet`).
- `@apply`는 쓰지 않아요. 반복되면 컴포넌트로 만들어요.
- 반응형은 모바일 우선이에요 (기본 = 모바일, `md:` `lg:`로 확장). 브레이크포인트는 [RESPONSIVE-GUIDE](../design/RESPONSIVE-GUIDE.md).
- 다크 모드는 토큰만 정의돼 있어요. 클래스에 `dark:`를 직접 쓰지 않고 토큰이 바뀌게 해요.

### shadcn 컴포넌트 추가 절차

설정은 `apps/web/components.json` (`ui` 경로 = `@/shared/ui`, 아이콘 = lucide).

1. 슬라이스에서 **처음 필요할 때** 하나씩 추가해요: `pnpm --filter @chagok/web dlx shadcn@latest add <name>`.
2. 생성 파일의 이름을 PascalCase로, 기본 스타일을 **차곡 토큰으로 바꿔요** (shadcn 기본 색 변수·임의 hex 제거, radius·타이포 토큰 적용).
3. default export가 있으면 named export로 바꿔요 (lint), `forwardRef`는 ref prop으로 바꿔요, import 정렬을 `pnpm format`·`eslint --fix`로 맞춰요.
4. `shared/ui/index.ts`에 공개 API를 추가하고 [COMPONENT-GUIDE](../design/COMPONENT-GUIDE.md) 표를 갱신해요.
5. 접근성(키보드·포커스·aria)이 스펙대로인지 확인하고 테스트를 추가해요.

## Lucide

- **역할**: 아이콘 (`lucide-react`).
- **하는 것**: **선(stroke) 아이콘만** 써요. 이모지·일러스트·채움 아이콘 금지.
- **하지 않는 것**: 다른 아이콘 라이브러리 추가, 아이콘 파일 임의 제작.

### 규칙

- import는 이름 있는 개별 아이콘: `import { Plus } from "lucide-react"`. (`import * as`나 동적 이름 조회는 번들이 커져요)
- 크기·굵기는 기본값을 써요: 화면 아이콘은 `size-5`(20px)로 지정하고 `strokeWidth`는 기본(2)을 유지해요. 특별한 이유가 없으면 바꾸지 않아요.
- **장식 아이콘은 `aria-hidden="true"`**: 옆에 텍스트가 있거나 의미가 다른 곳에 있을 때.
- **아이콘만 있는 버튼은 `aria-label`** 로 이름을 줘요. (아이콘은 `aria-hidden`)
- 색은 `currentColor`를 쓰므로 텍스트 색 토큰 클래스로 바꿔요.
- 내비게이션에 쓰는 아이콘은 [화면 설계서 README의 내비게이션 표](../screens/README.md#내비게이션-app-shell)를 따라요.

```tsx
// ✅
<button type="button" aria-label="메뉴 닫기" className="size-11 ...">
  <X className="size-5" aria-hidden="true" />
</button>

<Button><Plus className="size-5" aria-hidden="true" />입력</Button>
```

## Recharts (shadcn chart)

- **역할**: 매출 추이·지출 카테고리 차트. shadcn의 `chart` 컴포넌트(Recharts 래퍼)로 쓰고, 처음 차트가 필요한 슬라이스(대시보드)에서 추가해요. 지금은 설치돼 있지 않아요.
- **하는 것**: 토큰 색의 막대 차트, 키보드·스크린리더에 값 제공.
- **하지 않는 것**: 임의 색, 카테고리별 무지개 색, 차트에만 값이 있는 구성(텍스트 대체 없는 차트).

### 규칙 ([COMPONENT-GUIDE 차트 규칙](../design/COMPONENT-GUIDE.md))

- 색은 **토큰 CSS 변수**(`var(--primary)` 등)만 써요. hex를 쓰지 않아요.
- 지난 날 막대는 `primary-tint`, **오늘만 `primary`**. 지출 카테고리는 `expense` 단색 가로 막대, 금액순.
- 막대 상단 radius는 6px 이하, 격자선은 `border` 한 가닥, 축 글자는 `caption` + `text-sub`.
- **접근성 대체 텍스트**: 차트 영역에 `role="img"`와 요약 `aria-label`(예: "최근 7일 매출, 오늘 482,000원")을 주고, 같은 값을 표나 목록(시각적으로 숨겨도 돼요)으로도 제공해요. 막대에 키보드 포커스가 가고 값이 `aria-label`로 읽혀요.
- 툴팁 금액은 `Amount`. 애니메이션은 `duration-base`, `prefers-reduced-motion`이면 꺼요.
- 차트는 클라이언트 컴포넌트예요 (`"use client"`). 데이터 가공은 쿼리 `select`나 `lib/` 순수 함수에서 해요.

## 날짜 · 시간

- **역할**: 영업일(KST 달력 날짜 문자열 `YYYY-MM-DD`)과 표시 형식.
- **하는 것**: `shared/lib`의 KST 유틸(`todayKst()` 등)만 써요. 날짜 계산·포맷은 내장 `Intl`(`Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul" })`)로 해요.
- **하지 않는 것**: dayjs·date-fns·moment 같은 **날짜 라이브러리 추가**, `new Date()`로 "오늘"을 직접 계산(타임존이 사용자 기기를 따라가요), `Date` 객체를 컴포넌트·API 사이에 주고받기.

### 규칙

- 영업일은 `IsoDate` 문자열이에요. 서버 응답의 타임스탬프(`createdAt`)만 ISO-8601 UTC예요 ([ARCHITECTURE 9절](../architecture/ARCHITECTURE.md#9-날짜시간)).
- "오늘"은 `todayKst()`예요. 클라이언트가 `date`를 생략하면 서버(MSW 포함)가 KST 오늘을 써요.
- 날짜 더하기·빼기·비교는 `shared/lib`에 작은 순수 함수로 만들고 테스트해요 (`addDays(date, n)` 등).
- 표시는 [UX-WRITING](../UX-WRITING.md)의 날짜 표기를 따라요.
