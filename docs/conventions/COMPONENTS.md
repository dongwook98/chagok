# 컴포넌트·스타일 결정

린트·포맷이 잡는 규칙(default export 금지, import 순서, 클래스 정렬)은 [README 표](README.md#도구가-강제하는-것)에 있어요. 여기는 차곡의 선택만 적어요.

## 1. 파일 이름

| 대상                       | 규칙                                 | 예                                                              |
| -------------------------- | ------------------------------------ | --------------------------------------------------------------- |
| 컴포넌트 파일              | `PascalCase.tsx`                     | `SaleRow.tsx` (파일 이름 = 공개 컴포넌트)                       |
| 훅·유틸·스토어·쿼리·테스트 | `kebab-case.ts`                      | `use-create-sale.ts`, `quick-entry.store.ts`, `sale.queries.ts` |
| 슬라이스 폴더              | `kebab-case`                         | `features/add-sale`                                             |
| 세그먼트 폴더              | `ui/ model/ api/ lib/ config/` 5개만 |                                                                 |

- 슬라이스의 공개 API는 `index.ts` 하나이고 컴포넌트 하나당 파일 하나예요. 이름 규칙은 도구가 강제하지 않으니 리뷰에서 봐요.

## 2. 상태 4종은 공용 컴포넌트로

데이터를 보여주는 모든 영역은 **로딩 · 빈 · 에러** (+ 마감한 날의 읽기 전용)를 가져요. 문구는 화면 설계서와 [UX-WRITING](../UX-WRITING.md)을 따라요.

| 상태 | 컴포넌트                                                                            |
| ---- | ----------------------------------------------------------------------------------- |
| 로딩 | `LoadingState` (`role="status"`, 영역 높이 고정)                                    |
| 빈   | `EmptyState` (다음 행동 안내)                                                       |
| 에러 | `ErrorState` (`role="alert"`, 다시 시도 = `refetch`; 첫 필요 시 `shared/ui`에 추가) |

```tsx
if (isPending) return <LoadingState />;
if (isError) return <ErrorState onRetry={() => void refetch()} />;
if (data.items.length === 0) return <EmptyState title="아직 기록이 없어요" />;
return <SalesList items={data.items} />;
```

순서는 `isPending → isError → 빈 → 정상`이에요. 에러일 때 `data`를 쓰지 않아요.

## 3. variants는 `Record` 맵

`class-variance-authority`는 쓰지 않아요. `Button`처럼 `Record<Variant, string>` 맵을 써요. 유니온에 값이 늘면 맵에서 컴파일 오류가 나서 빠뜨릴 수 없어요. 3축 이상으로 복잡해지면 그때 `cva`를 PR로 논의해요.

```tsx
const TONES: Record<BadgeTone, string> = {
  warning: "bg-warning-tint text-warning",
  primary: "bg-primary-tint text-primary",
};
```

## 4. 스타일

- 색·간격·radius·그림자·타이포는 `globals.css`의 토큰만 써요. 임의값·hex 금지 (예외: `env(safe-area-inset-*)` `calc`, 라이브러리가 주는 CSS 변수 — 이유 한 줄 주석).
- 클래스 병합은 `cn()`이에요. 외부 `className`은 **마지막**에 넣어요. 단, **커스텀 토큰끼리는 덮어쓰기가 안 될 수 있어요** ([PITFALLS 1](PITFALLS.md#1-tailwind-merge가-커스텀-토큰을-오해해요)).
- 금액은 항상 `Amount`로 (`tabular-nums`, `482,000원`). `dark:`는 쓰지 않고 토큰이 바뀌게 해요.
- 아이콘: `size-5`, 장식은 `aria-hidden="true"`, 아이콘만 있는 버튼은 `aria-label`.

## 5. 접근성 (화면 설계서에 없는 공통 규칙)

- 터치 영역 ≥ 44px, `focus-visible` 링, 색만으로 상태를 전달하지 않아요 (아이콘·문구 병행).
- 폼 오류는 `aria-invalid` + `aria-describedby`. 상태 변화는 `role="status"`, 실패는 `role="alert"`.
- 시트·다이얼로그: 포커스 트랩, Esc, 닫으면 연 버튼으로 포커스 복귀 ([INPUT-UX](INPUT-UX.md)).

## 6. 크기

- 파일이 약 150줄을 넘거나 props가 6~7개를 넘으면 쪼갤 신호예요. 순서: 순수 계산 `lib/` → 폼·상태 `model/` 훅 → 하위 컴포넌트.
- props drilling이 2단계를 넘으면 `children` 합성을 먼저 봐요. 서버 데이터는 필요한 곳에서 직접 쿼리해요 (같은 키는 캐시돼요).
