# 컴포넌트 컨벤션

React 19 + Next.js App Router 기준이에요. 디자인 토큰·컴포넌트 스펙은 [COMPONENT-GUIDE](../design/COMPONENT-GUIDE.md), 화면별 상태·문구는 [화면 설계서](../screens/README.md)를 따라요.

## 1. 파일·폴더 이름

| 대상                                      | 규칙                     | 예                                                               |
| ----------------------------------------- | ------------------------ | ---------------------------------------------------------------- |
| 컴포넌트 파일                             | `PascalCase.tsx`         | `Button.tsx`, `SalesList.tsx`                                    |
| 그 외 파일 (훅·유틸·스키마·스토어·테스트) | `kebab-case.ts`          | `use-sales.ts`, `sales.queries.ts`, `cart.store.ts`, `format.ts` |
| 슬라이스 폴더                             | `kebab-case`             | `features/add-sale`, `widgets/low-stock-list`                    |
| 세그먼트 폴더                             | 아래 5개만               | `ui/` `model/` `api/` `lib/` `config/`                           |
| 테스트                                    | 대상 옆에 `*.test.ts(x)` | `format.test.ts`, `Button.test.tsx`                              |

- 세그먼트 역할: `ui/` 컴포넌트, `model/` 상태·타입·스토어, `api/` 쿼리·mutation 훅, `lib/` 순수 함수, `config/` 상수.
- 슬라이스의 공개 API는 `index.ts` 하나예요. 다른 슬라이스는 `index.ts`로만 가져와요. **(lint)**
- 슬라이스 안에서는 상대 경로, 다른 슬라이스·레이어는 `@/` 별칭을 써요.
- 한 파일에 공개 컴포넌트 하나. 그 파일에서만 쓰는 작은 보조 컴포넌트는 같은 파일에 두되 export 하지 않아요.
- 파일 이름과 공개 컴포넌트 이름은 같게 해요 (`Amount.tsx` → `Amount`).
- 이름 규칙은 도구로 강제하지 않아요 (리뷰에서 확인).

```text
features/add-sale/
├─ index.ts              # export { AddSaleForm } from "./ui/AddSaleForm"
├─ ui/AddSaleForm.tsx
├─ model/use-add-sale-form.ts
└─ api/use-create-sale.ts
```

## 2. export

- **named export만** 써요. `export default`는 금지예요. **(lint: `no-restricted-exports`)**
- default export를 허용하는 곳은 Next가 요구하는 파일뿐이에요 (`eslint.config.mjs`의 `DEFAULT_EXPORT_ALLOWED`).
  - `src/app/**`의 `page` `layout` `loading` `error` `global-error` `not-found` `template` `default` `route` `manifest` `icon` `apple-icon` `opengraph-image` `sitemap` `robots`
  - `*.config.{js,mjs,ts,mts}` 설정 파일
- `index.ts`는 이름 있는 재export만 해요. 정렬은 도구가 해요. **(lint: `simple-import-sort/exports`)**

```ts
// ✅ shared/ui/index.ts
export { Button, type ButtonProps } from "./Button";

// ❌
export default function Button() {}
```

## 3. props

- props 타입은 `type XxxProps`로 만들고 `interface`는 안 써요. **(lint: `consistent-type-definitions`)**
- 함수 매개변수에서 바로 구조분해해요. 기본값도 거기서 줘요.
- 컴포넌트는 `function` 선언으로 써요 (`const X = () =>` 대신). 공개 컴포넌트의 반환 타입은 생략해도 돼요.
- `children`은 `ReactNode`예요. 문자열만 받을 때는 `string`으로 좁혀요.
- 이벤트 핸들러 props는 `onXxx`, 컴포넌트 안에서 만드는 함수는 `handleXxx`예요.
- boolean props는 `is`/`has`/`can`으로 시작해요. 단, 네이티브 HTML 속성을 그대로 이어받는 이름(`disabled`, `loading` 등 이미 `Button`이 쓰는 것)은 예외예요.
- 새 컴포넌트가 HTML 요소를 감싸면 `ComponentProps<"button">`으로 네이티브 props를 이어받아요.
- **ref는 일반 prop이에요 (React 19).** `forwardRef`를 쓰지 않아요. `ComponentProps<"button">`에 `ref`가 이미 들어 있어서 `...props`로 넘기면 돼요.

```tsx
// ✅
import type { ComponentProps } from "react";

export type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  loading?: boolean;
  onRetry?: () => void;
};

export function Button({ variant = "primary", loading = false, ...props }: ButtonProps) {
  return <button aria-busy={loading || undefined} {...props} />;
}

// ❌ React 19에서는 필요 없어요
export const Button = forwardRef<HTMLButtonElement, ButtonProps>((props, ref) => (
  <button ref={ref} {...props} />
));
```

## 4. 렌더링

### 조건부 렌더링

- 숫자 조건에 `&&`를 쓰지 않아요. `0`이 화면에 찍혀요. 삼항이나 불리언 변환을 써요.
- 렌더링하지 않을 때는 `null`을 명시해요 (기존 코드와 같은 스타일).

```tsx
// ✅
{
  items.length > 0 ? <List items={items} /> : <EmptyState title="아직 기록이 없어요" />;
}
{
  description ? <p>{description}</p> : null;
}

// ❌ items.length가 0이면 "0"이 보여요
{
  items.length && <List items={items} />;
}
```

### 리스트 key

- `key`는 데이터의 안정적인 id예요 (`sale.id`).
- 배열 인덱스는 순서가 바뀌지 않는 정적 목록에서만 써요. 값 자체가 고유하면 그 값을 써요 (예: `StackMark`의 막대 `y`).
- `Math.random()`·`Date.now()`를 key로 쓰지 않아요.

### 파생 상태

- 다른 상태·props에서 계산할 수 있는 값은 **렌더 중에 계산**해요. 비용이 크면 `useMemo`. `useEffect`로 state를 맞추지 않아요. (AGENTS.md 불변 규칙)
- 서버 데이터에서 파생한 값은 쿼리의 `select`로 계산해요.
- `useEffect`는 외부 시스템과 동기화할 때만 써요 (이벤트 리스너, MSW 시작 등). **(lint: `react-hooks`)**

```tsx
// ✅
const total = sales.reduce((sum, s) => sum + s.amount, 0);
const isLowStock = item.quantity <= item.lowStockThreshold;

// ❌ 불필요한 렌더 한 번 더, 값이 한 박자 늦어요
const [total, setTotal] = useState(0);
useEffect(() => setTotal(sales.reduce((sum, s) => sum + s.amount, 0)), [sales]);
```

## 5. 서버/클라이언트 경계

- 기본은 서버 컴포넌트예요. `"use client"`는 **필요한 가장 작은 leaf**에만 붙여요 (상태·이벤트·브라우저 API·클라이언트 훅이 있는 컴포넌트).
- 클라이언트 컴포넌트가 import 하는 모듈은 모두 클라이언트 번들에 들어가요. 서버 전용 코드(비밀 값 등)를 섞지 않아요.
- 서버 컴포넌트에서 클라이언트 컴포넌트로 넘기는 props는 직렬화 가능한 값만이에요 (함수 불가, 이벤트 핸들러는 클라이언트 안에서 만들어요).
- `shared/ui`의 순수 표현 컴포넌트(`Card`, `Amount`)는 지시어 없이 서버·클라이언트 양쪽에서 써요. 상태가 필요한 컴포넌트(`BottomSheet` 등)만 `"use client"`를 달아요.
- 자세한 라우트 구조는 [NEXTJS.md](NEXTJS.md).

## 6. 상태: 로딩·빈·에러

- 데이터를 보여주는 모든 영역은 **로딩 · 빈 · 에러** 세 상태를 가져요. 화면 설계서의 문구·구성을 따라요.
- 공용 컴포넌트를 써요. 직접 새로 만들지 않아요.

| 상태 | 컴포넌트                                                      | 비고                                                            |
| ---- | ------------------------------------------------------------- | --------------------------------------------------------------- |
| 로딩 | `LoadingState`                                                | `role="status"`. 영역 높이를 고정해서 레이아웃이 튀지 않게 해요 |
| 빈   | `EmptyState`                                                  | 다음 행동을 안내해요                                            |
| 에러 | `ErrorState` (슬라이스에서 처음 필요할 때 `shared/ui`에 추가) | `role="alert"`, "다시 시도"는 쿼리 `refetch`                    |

```tsx
const { data, isPending, isError, refetch } = useQuery(salesQueries.list({ from, to }));

if (isPending) return <LoadingState />;
if (isError) return <ErrorState onRetry={() => void refetch()} />;
if (data.length === 0) return <EmptyState title="아직 기록이 없어요" />;
return <SalesList sales={data} />;
```

- 에러 상태에서 `data`를 쓰지 않아요 (판별 유니온으로 좁혀지게 `isPending → isError → 빈 → 정상` 순서로 early return).
- 화면 문구는 담백한 해요체, 키는 [UX-WRITING](../UX-WRITING.md)을 참조해요.

## 7. 접근성 체크리스트

새 컴포넌트·화면을 만들 때마다 확인해요 (WCAG AA).

- [ ] **시맨틱 태그**: 클릭은 `button`, 이동은 `a`/`Link`, 목록은 `ul/li`, 구역은 `section`/`nav`/`main`. `div onClick`을 쓰지 않아요.
- [ ] **label 연결**: 모든 입력은 `<label htmlFor>`나 감싸는 `<label>`로 이름이 있어요. placeholder는 label이 아니에요.
- [ ] **오류·도움말 연결**: `aria-describedby`, 잘못된 값은 `aria-invalid`. 오류 영역은 `role="alert"`.
- [ ] **아이콘만 있는 버튼**은 `aria-label`. 장식 아이콘은 `aria-hidden="true"` ([LIBRARIES.md](LIBRARIES.md#lucide)).
- [ ] **키보드**: Tab 순서가 시각 순서와 같고, Enter/Space/Esc/화살표가 기대대로 동작해요. 포커스 트랩이 필요한 시트·다이얼로그는 닫을 때 포커스를 돌려줘요.
- [ ] **focus-visible**: 포커스 링은 전역 `:focus-visible` 스타일을 써요. `outline-none`으로 지우지 않아요.
- [ ] **상태 알림**: 로딩은 `role="status"`, 에러는 `role="alert"`, 토스트는 `role="status"`.
- [ ] **터치 영역** 44px 이상, **대비** 4.5:1 이상 (토큰 색을 쓰면 `tokens.test.ts`가 검사해요).
- [ ] **색만으로 의미를 전달하지 않아요**: 아이콘·문구를 같이 써요.
- [ ] `prefers-reduced-motion`이면 움직임을 꺼요.

## 8. 스타일

- **Tailwind 토큰 클래스만** 써요 (`bg-surface`, `text-text-sub`, `rounded-card`, `p-5`). 임의 hex·px를 쓰지 않아요. 예외는 [LIBRARIES.md](LIBRARIES.md#tailwind--shadcn)에 적어요.
- 클래스 순서는 Prettier 플러그인이 정렬해요. 손으로 맞추지 않아요. **(format)**
- 클래스 병합은 `cn()`(`@/shared/lib`)으로 해요. 문자열 템플릿으로 이어 붙이지 않아요. 외부에서 받은 `className`은 **마지막**에 넣어요.
- `style={{}}`은 런타임에 정해지는 값(CSS 변수 전달 등)에만 써요.

### variants 패턴

`class-variance-authority`는 설치하지 않았어요. 기존 `Button`처럼 **`Record<Variant, string>` 맵**을 써요.

```tsx
export type BadgeTone = "warning" | "primary" | "neutral";

const TONES: Record<BadgeTone, string> = {
  warning: "bg-warning-tint text-warning",
  primary: "bg-primary-tint text-primary",
  neutral: "bg-surface-sunken text-text-sub",
};

export type BadgeProps = ComponentProps<"span"> & { tone?: BadgeTone };

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return <span className={cn("rounded-full px-2 text-micro", TONES[tone], className)} {...props} />;
}
```

- 맵은 `Record<유니온, string>`이라서 항목을 빠뜨리면 컴파일 오류가 나요. **(ts)**
- 변형 조합이 3축 이상으로 늘어 맵이 복잡해지면 그때 `cva` 도입을 PR로 논의해요.
- 금액은 항상 `Amount`로 보여줘요 (`tabular-nums` 적용, `482,000원` 형식).

## 9. 크기·분리

- 파일이 **약 150줄**을 넘으면 분리를 검토해요. (JSX가 길거나, 훅·헬퍼가 섞였거나, 한 파일에서 역할이 둘 이상이면)
- 분리 순서: ① 순수 계산은 `lib/` 함수로 ② 폼·상태 로직은 `model/` 훅으로 ③ 덩어리 UI는 하위 컴포넌트로.
- props가 6~7개를 넘으면 컴포넌트가 너무 많은 일을 하는 신호예요. 쪼개거나 `children`으로 합성해요.
- `props drilling`이 2단계를 넘으면 합성(`children`/슬롯)을 먼저 고려해요. 서버 데이터는 필요한 곳에서 직접 쿼리해요 (같은 key는 캐시돼요).
