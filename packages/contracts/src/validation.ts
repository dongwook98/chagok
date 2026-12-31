/**
 * 필드 검증 문구 (UX-WRITING 5). 키 이름은 UX-WRITING의 `VAL.*`와 같아요.
 * contracts 스키마의 `error`가 이 문구를 쓰고, 웹의 `shared/config/copy.ts`가 그대로 다시 내보내요 (한 곳에서만 정해요).
 */
export const VAL = {
  email: { required: "이메일을 입력해 주세요", format: "이메일 형식을 확인해 주세요" },
  password: {
    required: "비밀번호를 입력해 주세요",
    min: "비밀번호는 8자 이상으로 입력해 주세요",
  },
  storeName: {
    required: "매장 이름을 입력해 주세요",
    max: "매장 이름은 30자까지 쓸 수 있어요",
  },
  businessType: { required: "업종을 선택해 주세요" },
  taxType: { required: "과세 유형을 선택해 주세요" },
  date: {
    required: "날짜를 선택해 주세요",
    future: "오늘 이후 날짜는 선택할 수 없어요",
  },
  range: {
    order: "시작일이 종료일보다 늦어요",
    max: "기간은 92일까지 볼 수 있어요",
  },
  sale: {
    amount: {
      min: "금액은 0원 이상이어야 해요",
      max: "9,999,999,999원까지 입력할 수 있어요",
    },
    anyPositive: "금액을 하나 이상 입력해 주세요",
  },
  expense: {
    amount: { positive: "금액은 0보다 커야 해요" },
    category: { required: "카테고리를 선택해 주세요" },
  },
  memo: { max: "메모는 200자까지 쓸 수 있어요" },
  categoryName: {
    required: "이름을 입력해 주세요",
    max: "이름은 20자까지 쓸 수 있어요",
  },
  fixedCostName: {
    required: "이름을 입력해 주세요",
    max: "이름은 20자까지 쓸 수 있어요",
  },
  itemName: {
    required: "품목 이름을 입력해 주세요",
    max: "품목 이름은 30자까지 쓸 수 있어요",
  },
  unit: { required: "단위를 선택해 주세요" },
  quantity: {
    min: "수량은 0 이상이어야 해요",
    max: "수량이 너무 커요",
    decimals: "소수 둘째 자리까지 입력할 수 있어요",
  },
  minQuantity: { min: "최소 수량은 0 이상이어야 해요" },
  delta: {
    required: "조정할 수량을 입력해 주세요",
    insufficient: "재고가 부족해서 줄일 수 없어요",
  },
  startingCash: { min: "시작 시재는 0원 이상이어야 해요" },
  cashCounted: {
    required: "실제 현금을 입력해 주세요",
    min: "실제 현금은 0원 이상이어야 해요",
  },
  defaultStartingCash: { min: "기본 시작 시재는 0원 이상이어야 해요" },
  /** PATCH 요청에 바꿀 필드가 하나도 없을 때 */
  update: { empty: "수정할 내용을 입력해 주세요" },
} as const;
