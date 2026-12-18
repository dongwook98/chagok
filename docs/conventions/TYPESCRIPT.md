# TypeScript 결정

`any`·`!`·`enum`·`interface`·default export는 ESLint가 막아요 ([README 표](README.md#도구가-강제하는-것)). `enum` 대신 쓸 것만 아래에 있어요.

## 1. enum 대신 `as const` + Zod enum

```ts
// packages/contracts
export const PAYMENT_METHODS = ["card", "cash", "transfer", "delivery"] as const;
export const PaymentMethodSchema = z.enum(PAYMENT_METHODS);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {/* 전부 채워야 컴파일돼요 */};
```

값 목록·스키마·타입·라벨을 한 파일에 같이 둬요.

## 2. 타입의 출처는 contracts

- 도메인 타입(`SalesEntry`, `Won`, `IsoDate`)은 `@chagok/contracts`에서만 가져와요. web에서 같은 모양을 다시 선언하지 않아요.
- 서버 응답은 `shared/api`에서 스키마로 `parse`한 결과만 써요. `as`로 단언하지 않아요. 단언이 필요해 보이면 계약이 틀린 거예요.
- 이름: `XxxSchema`(스키마) · `Xxx`(출력) · `CreateXxxInput` / `UpdateXxxInput`(입력). 코드 이름은 [GLOSSARY](../GLOSSARY.md)와 맞춰요.
- 폼 타입은 `z.input` / `z.output`을 구분해요 ([LIBRARIES](LIBRARIES.md#react-hook-form)).

## 3. 오류는 `ApiError` 하나

- `shared/api`의 `ApiError`(`code` `message` `status` `details`)가 서버 envelope을 변환해요 (첫 슬라이스에서 추가).
- `catch (error: unknown)` → `instanceof ApiError`로 좁혀 `code`로 분기해요. 코드는 contracts의 오류 코드 유니온을 써요 (문자열 리터럴 흩뿌리기 금지).

```ts
if (error instanceof ApiError && error.code === "DAY_CLOSED") showClosedNotice();
else throw error;
```

## 4. 비동기 상태는 판별 유니온

불리언 여러 개(`isLoading && !isError && data`) 대신 상태가 하나로 좁혀지게 해요. TanStack Query의 `isPending / isError / isSuccess`를 그대로 쓰고, 직접 만든 상태는 `{ status: "idle" | "saving" | "error"; … }` 형태로 써요.

## 5. 네이밍 (도구 밖)

| 대상             | 규칙                    | 예                                                            |
| ---------------- | ----------------------- | ------------------------------------------------------------- |
| 모듈 수준 불변값 | `UPPER_SNAKE_CASE`      | `PAYMENT_METHODS`, `VARIANTS`                                 |
| 쿼리 팩토리·키   | `xxxQueries`, `xxxKeys` | `saleQueries`, `closingKeys`                                  |
| boolean          | `is` `has` `can` 접두   | `isLowStock`, `hasChanges`                                    |
| 미리보기 값      | `preview` 접두          | `previewTotal` ([DOMAIN 3](DOMAIN.md#3-금액은-정수-원이에요)) |
