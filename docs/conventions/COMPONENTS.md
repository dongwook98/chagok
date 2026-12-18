# 컴포넌트 규칙

일반 원칙(합성, boolean prop 남발 피하기, compound 컴포넌트)은 `vercel-composition-patterns` 스킬을 따라요. 여기는 차곡에서 **언제 나누고, 어떻게 이름 짓고, 어디까지 책임지는지**를 정해요.

## 1. 컴포넌트 종류

| 종류      | 이름                              | 하는 일                                                  | 하지 않는 일                            |
| --------- | --------------------------------- | -------------------------------------------------------- | --------------------------------------- |
| 화면      | `XxxScreen`                       | 라우트 하나의 전체. 쿼리를 부르고 상태 4종을 나눠 그려요 | 세부 마크업을 길게 쓰지 않아요          |
| 섹션      | `XxxList` `XxxPanel` `XxxSummary` | 화면의 한 덩어리. 자기 데이터는 자기가 쿼리해요          | 다른 섹션의 상태를 알지 않아요          |
| 폼        | `AddXxxForm` `EditXxxForm`        | RHF + mutation. 성공 시 `onDone()` 호출                  | 시트·다이얼로그를 직접 열고 닫지 않아요 |
| 행·아이템 | `XxxRow` `XxxItem`                | props만 받아 그려요. 클릭은 `onSelect` 콜백              | 쿼리·mutation을 부르지 않아요           |
| 공용 UI   | `shared/ui`                       | 도메인 모르는 기본 부품                                  | 도메인 타입을 props로 받지 않아요       |

## 2. 언제 나누나

아래 중 하나라도 맞으면 나눠요.

- 파일이 **150줄**을 넘어요.
- JSX 안에 `map`으로 그리는 항목이 **10줄 이상**이에요 → `XxxRow`로.
- 같은 컴포넌트 안에 **독립된 쿼리가 2개 이상**이고 각자 로딩·에러를 가져요 → 섹션으로 나눠 각자 상태를 그려요.
- 조건부 렌더 분기가 **3개 이상**이에요 (`mode === "a" ? … : mode === "b" ? …`) → 분기별 컴포넌트.
- 폼 로직(필드·검증·제출)과 배치(시트·카드)가 한 파일에 같이 있어요 → 폼과 컨테이너를 나눠요.

나누지 않아요.

- 한 번만 쓰고 20줄 이하인 마크업을 "재사용될지도 몰라서" 빼지 않아요.
- props를 그대로 넘기기만 하는 래퍼 컴포넌트를 만들지 않아요.

## 3. props

- 6개를 넘으면 신호예요. 먼저 `children`·슬롯 합성을 봐요.
- boolean prop으로 모양을 바꾸지 않아요 (`isCompact`, `showHeader`). `variant` 유니온이나 합성을 써요.
- 콜백 이름은 `onXxx` (`onDone`, `onSelect`, `onRetry`). 상태를 바꾸는 setter(`setOpen`)를 그대로 넘기지 않아요.
- 도메인 객체를 통째로 넘겨도 돼요 (`<SaleRow sale={sale} />`). 필드를 하나씩 풀지 않아요.
- 서버 데이터를 props로 2단계 넘게 내리지 않아요. 아래에서 같은 쿼리를 다시 부르면 캐시에서 나와요.

## 4. 상태 4종

데이터를 보여주는 섹션은 모두 **로딩 · 빈 · 에러** (+ 마감한 날의 읽기 전용)를 그려요. 문구는 화면 설계서와 [UX-WRITING](../UX-WRITING.md)을 따라요.

```tsx
const { data, isPending, isError, refetch } = useQuery(salesQueries.list(date));

if (isPending) return <LoadingState />;
if (isError) return <ErrorState onRetry={() => void refetch()} />;
if (data.items.length === 0) return <EmptyState title="아직 기록이 없어요" />;
return <SalesList items={data.items} />;
```

- 순서는 `isPending → isError → 빈 → 정상`이에요 (react-query 스킬과 다른 점은 [README](README.md#외부-스킬과-다르게-하는-것)).
- 로딩 영역은 최종 높이와 비슷하게 고정해서 화면이 튀지 않게 해요.
- M1에서는 `Suspense`·`useSuspenseQuery`를 쓰지 않아요.

## 5. 이름·파일

| 대상                | 규칙                                       | 예                                         |
| ------------------- | ------------------------------------------ | ------------------------------------------ |
| 컴포넌트 파일       | `PascalCase.tsx`, 파일당 공개 컴포넌트 1개 | `SaleRow.tsx`                              |
| 같은 파일 내부 전용 | 같은 파일 아래쪽에 두고 export 안 함       | `function RowAmount()`                     |
| props 타입          | `XxxProps`, 같은 파일                      | `type SaleRowProps = { sale: SalesEntry }` |

## 6. 스타일

- 색·간격·radius·그림자·타이포는 `globals.css` 토큰만. 임의값·hex 금지.
- 클래스 병합은 `cn()`, 외부 `className`은 **마지막**에. 커스텀 토큰 충돌은 [PITFALLS](PITFALLS.md) 참고.
- variants는 `Record<Variant, string>` 맵이에요. `cva`는 3축 이상일 때 PR로 논의해요.
- 금액은 항상 `Amount` (`tabular-nums`, `482,000원`). `dark:`는 쓰지 않고 토큰이 바뀌게 해요.
- 아이콘: Lucide `size-5`, 장식은 `aria-hidden="true"`, 아이콘만 있는 버튼은 `aria-label`.

## 7. 접근성

- 터치 영역 ≥ 44px, `focus-visible` 링, 색만으로 상태를 전달하지 않아요.
- 폼 오류는 `aria-invalid` + `aria-describedby`. 상태 변화는 `role="status"`, 실패는 `role="alert"`.
- 시트·다이얼로그: 포커스 트랩, Esc, 닫으면 연 버튼으로 포커스 복귀 ([INPUT-UX](INPUT-UX.md)).
