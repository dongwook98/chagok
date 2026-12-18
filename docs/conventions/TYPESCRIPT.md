# 타입 규칙

`any`·`!`·`enum`·`interface`·타입 import 형식은 ESLint가 막아요 ([README 표](README.md#도구가-강제하는-것)). 여기는 **타입을 어디서 가져오고 어떻게 만드는지**예요.

## 1. 타입의 출처

| 타입                                           | 출처                                                          |
| ---------------------------------------------- | ------------------------------------------------------------- |
| 도메인 데이터 (`SalesEntry`, `Won`, `IsoDate`) | `@chagok/contracts`의 `z.infer`. web에서 다시 선언하지 않아요 |
| API 입력 (`CreateSalesEntryInput`)             | contracts                                                     |
| 폼 값                                          | `z.input<typeof Schema>` / 제출 값 `z.output`                 |
| 컴포넌트 props                                 | 그 컴포넌트 파일의 `XxxProps`                                 |
| 라이브러리 타입                                | 라이브러리에서 import (`QueryKey`, `UseFormReturn`)           |

- 도메인 타입 일부만 필요하면 새로 만들지 말고 `Pick<SalesEntry, "id" | "amount">`.
- 화면 전용 모양(예: 차트 한 점 `{ date: IsoDate; total: Won }`)은 그 도메인 파일 안에 `type`으로 두고, 두 도메인이 쓰게 되면 contracts로 올려요.

## 2. 타입을 만드는 방법

- **값에서 타입을 뽑아요.** 목록이 있으면 `as const` 배열 → `z.enum` → `z.infer` 순서예요. 타입을 먼저 쓰고 값을 맞추지 않아요.

```ts
// packages/contracts
export const PAYMENT_METHODS = ["card", "cash", "transfer", "delivery"] as const;
export const PaymentMethodSchema = z.enum(PAYMENT_METHODS);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {/* 전부 채워야 컴파일돼요 */};
```

- **분기마다 모양이 다르면 판별 유니온**이에요 (`kind: "sale" | "expense" | "stock"`). 선택 필드 여러 개(`saleId?`, `expenseId?`)로 표현하지 않아요.
- 유니온을 `switch`로 다룰 때 `default`에서 `const _exhaustive: never = x`로 빠짐을 막아요.
- 객체 리터럴의 모양을 확인만 하고 싶으면 `satisfies` (`const ROUTES = {...} satisfies Record<Menu, string>`). `as`로 단언하지 않아요.
- 브랜드 타입(`Won`, `IsoDate`)은 contracts 스키마를 통과한 값만 가져요. 숫자 리터럴을 `as Won`으로 만들지 않아요 (테스트 빌더 제외).

## 3. 단언과 좁히기

- `as`는 쓰지 않아요. 예외: `as const`, 테스트 빌더, DOM 이벤트 타입 (`e.target as HTMLInputElement`) — 이유 주석.
- 서버 응답은 `shared/api`에서 스키마로 `parse`한 결과만 써요. 단언이 필요해 보이면 계약이 틀린 거예요.
- `unknown`은 `instanceof`·스키마 `safeParse`·`in`으로 좁혀요.
- 배열 인덱스는 `undefined`가 포함돼요 (`noUncheckedIndexedAccess`). `items[0]?.name` 또는 먼저 길이 확인.

## 4. 오류 타입

- `shared/api`의 `ApiError`(`code` `message` `status` `details`)만 써요.
- `catch (error: unknown)` → `error instanceof ApiError` → `error.code`로 분기. 코드는 contracts의 오류 코드 유니온이에요 (문자열 리터럴 흩뿌리기 금지).

```ts
if (error instanceof ApiError && error.code === "DAY_CLOSED") showClosedNotice();
else throw error;
```

## 5. 함수 타입

- export하는 함수는 **매개변수 타입**을 꼭 쓰고, 반환 타입은 추론에 맡겨요. 예외: 반환 모양이 계약인 함수(쿼리 `queryFn`, 공개 순수 함수)는 반환 타입을 써요.
- 선택 매개변수 3개 이상 → 객체 하나.
- 제네릭은 호출하는 쪽이 타입을 2개 이상 다르게 쓸 때만 만들어요.

## 6. 이름

| 대상             | 규칙                              | 예                                   |
| ---------------- | --------------------------------- | ------------------------------------ |
| 타입             | `PascalCase`                      | `SalesEntry`, `SaleRowProps`         |
| Zod 스키마       | `XxxSchema`                       | `CreateSalesEntrySchema`             |
| 입력 타입        | `CreateXxxInput` `UpdateXxxInput` | [GLOSSARY](../GLOSSARY.md)와 맞춰요  |
| 모듈 수준 불변값 | `UPPER_SNAKE_CASE`                | `PAYMENT_METHODS`                    |
| 쿼리 키·옵션     | `xxxKeys`, `xxxQueries`           | `salesKeys`, `closingQueries`        |
| boolean          | `is` `has` `can`                  | `isLowStock`, `hasChanges`           |
| 미리보기 값      | `preview` 접두                    | `previewTotal` ([DOMAIN](DOMAIN.md)) |
