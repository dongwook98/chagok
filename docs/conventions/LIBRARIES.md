# 라이브러리 결정

버전은 `apps/web/package.json` 기준이에요. 새 라이브러리는 PR에서 이유를 적고 Node 20.10 `engines`를 확인해요. 동작 함정은 [PITFALLS](PITFALLS.md)에 있어요.

## TanStack Query

| 무엇                         | 위치                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `QueryClient` 기본값         | `app/providers.tsx` 한 곳 ([기본값 표](PITFALLS.md#4-tanstack-query-기본값은-차곡에-맞지-않아요)) |
| fetch 클라이언트, `ApiError` | `shared/api`                                                                                      |
| 키 + 조회 `queryOptions`     | `entities/<x>/api/<x>.queries.ts` (`xxxKeys`, `xxxQueries`)                                       |
| mutation 훅                  | `features/<x>/api/use-<action>.ts`                                                                |

- 키는 [ARCHITECTURE 5.1](../architecture/ARCHITECTURE.md#51-쿼리-키-규칙) 표 그대로, `xxxKeys.all` → `list(params)` → `detail(id)`로 prefix가 넓은 쪽부터 이어요. 컴포넌트에 문자열 키를 쓰지 않아요.
- mutation은 성공 시 [ARCHITECTURE 5.2](../architecture/ARCHITECTURE.md#52-mutation--무효화)의 쿼리를 `xxxKeys.all`로 invalidate해요. 다른 엔티티 키는 그 엔티티 `index.ts`로 가져와요.
- 파생 값은 `select`로, 오류는 `error instanceof ApiError`로 좁혀요.

```ts
export const saleQueries = {
  summary: (date: IsoDate) =>
    queryOptions({ queryKey: saleKeys.summary(date), queryFn: () => fetchSalesSummary(date) }),
};
```

## Zustand

- UI 상태만 (시트 열림·종류, 사이드바 접힘, 사용자가 고른 날짜·범위). 서버 데이터·폼 값·"오늘"·파생 값은 넣지 않아요. `persist`는 쓰지 않아요.
- 위치: 그 UI를 소유한 슬라이스의 `model/<name>.store.ts` (예: `widgets/quick-entry-sheet/model/quick-entry.store.ts`). `index.ts`로 훅만 내보내요.
- `create<State>()(…)` 커리 형태, **selector로 구독**해요 (`useStore((s) => s.isOpen)`). 여러 값은 `useShallow`. 구조분해로 스토어 전체를 받지 않아요.

## React Hook Form

- 검증은 `zodResolver` + contracts 스키마예요. 문구는 스키마 `error`에 UX-WRITING `VAL.*`를 넣어요.
- 타입: `useForm<z.input<typeof S>, unknown, z.output<typeof S>>` — 필드 값은 input, `onSubmit` 값은 output.
- 일반 입력은 `register`, 커스텀 입력(`NumberKeypad`, 세그먼트)에만 `Controller`. 금액은 폼 상태에 `number`로 넣어요 ([DOMAIN 3](DOMAIN.md#3-금액은-정수-원이에요)).
- 서버 `VALIDATION_ERROR.details`는 `setError`로 필드에 연결해요 ([INPUT-UX 3](INPUT-UX.md#3-저장)).
- 폼 값에서 나오는 표시는 `watch`로 렌더 중 계산해요.

## Zod

- 스키마는 `packages/contracts`에만. 응답 파싱은 `shared/api`에서, 오류 메시지는 해요체. 문법은 [PITFALLS 6](PITFALLS.md#6-zod-4-문법).
- 한도는 contracts에서 한 번만 정해요 (`WonSchema`: 0 이상 정수, ≤ 9,999,999,999).

## MSW

| 무엇                 | 위치                                                      |
| -------------------- | --------------------------------------------------------- |
| 핸들러               | `shared/mocks/handlers/<resource>.ts`                     |
| 메모리 DB·시드       | `shared/mocks/db.ts`, `seed.ts` (약 30일치 카페)          |
| 브라우저·테스트 서버 | `browser.ts` (`setupWorker`), `server.ts` (`msw/node`)    |
| 테스트 데이터 빌더   | `shared/mocks/builders.ts` (`buildSale({ cash: 30000 })`) |

- `http` + `HttpResponse`, 요청은 contracts로 `safeParse`, 응답은 API-SPEC envelope, 지연 300~600ms, 오류 시뮬레이션은 `?__error=<CODE>`. 자세한 규칙은 [PITFALLS 7](PITFALLS.md#7-msw), [API-SPEC](../api/API-SPEC.md#m1-msw-구현-메모).
- 워커 파일 `public/mockServiceWorker.js`는 생성물이라 고치지 않아요.

## Tailwind · shadcn · Lucide · Recharts

- 임의값 금지, `@apply` 금지, 모바일 우선(`md:` `lg:`로 확장). 토큰은 `globals.css`가 기준이에요 ([COLOR-TYPOGRAPHY](../design/COLOR-TYPOGRAPHY.md)).
- **shadcn은 처음 필요할 때 한 컴포넌트씩** `pnpm --filter @chagok/web dlx shadcn@latest add <name>` → PascalCase 파일 → 차곡 토큰으로 스타일 재정의 → default export를 named로, `forwardRef`를 ref prop으로 → `shared/ui/index.ts`와 [COMPONENT-GUIDE](../design/COMPONENT-GUIDE.md) 갱신 → 접근성 확인·테스트.
- Lucide는 선 아이콘만, 이름 있는 개별 import (`import { Plus } from "lucide-react"`).
- Recharts는 shadcn `chart`로, 첫 차트 슬라이스에서 추가해요. 색은 토큰 CSS 변수만, 값은 텍스트로도 제공해요. barrel 규칙은 [PITFALLS 2](PITFALLS.md#2-barrel에-무거운-모듈을-넣지-않아요).
- 날짜 라이브러리는 쓰지 않아요 (`Intl` + `shared/lib/date`).
