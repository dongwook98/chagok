/**
 * 화면 문구 상수. 기준은 docs/UX-WRITING.md이고, 키 이름도 그 문서를 따라요.
 * 문구를 바꿀 때는 UX-WRITING을 먼저 고치고 여기를 맞춰요.
 */

import { ERROR_MESSAGES } from "@chagok/domain";

export const BTN = {
  save: "저장",
  cancel: "취소",
  delete: "삭제",
  add: "추가",
  retry: "다시 시도",
  close: "닫기",
  back: "이전",
  addSale: "매출 입력",
  addExpense: "지출 입력",
  adjustStock: "재고 조정",
  addItem: "품목 추가",
  addFixedCost: "고정비 추가",
  closeDay: "마감하기",
  closeDayAgain: "다시 마감하기",
  reopen: "마감 다시 열기",
  reopenConfirm: "다시 열기",
  keepEditing: "계속 입력",
  viewAll: "모두 보기",
  showMore: "더 보기",
  goClosing: "마감하러 가기",
  quickEntry: "입력",
} as const;

/** 필드 검증 문구(`VAL.*`)는 contracts 스키마와 같은 값을 써요 (한 곳에서만 정해요) */
export { VAL } from "@chagok/contracts";

/**
 * UX-WRITING 4. 서버 `message`가 있으면 그것을 우선하지만, 기본 문구는 이 표예요.
 * 서버가 만드는 문구(`CONFLICT_*`·`LOGIN_FAILED` 등)는 @chagok/domain의 `ERROR_MESSAGES`와 같은 값이에요.
 */
export const ERR = {
  ...ERROR_MESSAGES,
  VALIDATION_ERROR: "입력한 내용을 다시 확인해 주세요",
  UNAUTHORIZED: "로그인이 필요해요",
  FORBIDDEN: "이 작업을 할 수 없어요",
  NOT_FOUND: "찾을 수 없어요. 이미 삭제됐을 수 있어요",
  CONFLICT: "이미 처리된 요청이에요. 새로고침한 뒤 다시 해 주세요",
  DAY_CLOSED: "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요",
  INSUFFICIENT_STOCK: "재고가 부족해서 줄일 수 없어요",
  TOO_MANY_REQUESTS: "시도가 너무 많아요. 잠시 후 다시 시도해 주세요",
  INTERNAL: "문제가 생겼어요. 잠시 후 다시 시도해 주세요",
  NETWORK: "연결이 불안정해요. 인터넷 연결을 확인하고 다시 시도해 주세요",
  LOAD: "불러오지 못했어요",
} as const;

export const LABEL = {
  closing: { open: "마감 전", closed: "마감했어요", reopened: "다시 열었어요" },
  lowStock: "재고 부족",
  lowStockRemaining: (quantity: string) => `${quantity} 남았어요`,
  lowStockMin: (quantity: string) => `최소 ${quantity}`,
  insights: "오늘의 한 줄",
  today: "오늘",
  loading: "불러오고 있어요",
  saving: "저장하고 있어요",
} as const;

/** 대시보드 어제 비교 (UX-WRITING 6). 금액은 `formatWon`으로 만든 문자열을 받아요 */
export const CMP = {
  more: (diff: string) => `어제보다 ${diff} 더 벌었어요`,
  less: (diff: string) => `어제보다 ${diff} 적게 벌었어요`,
  equal: "어제와 똑같이 벌었어요",
  noYesterday: "어제는 매출 기록이 없어요",
  noToday: (yesterday: string) => `아직 오늘 매출이 없어요. 어제는 ${yesterday} 벌었어요`,
  none: "아직 오늘 매출이 없어요",
} as const;

export const EMPTY = {
  dashboard: {
    title: "아직 기록이 없어요",
    description: "오늘 첫 매출을 입력해 보세요",
  },
  dashboardTrend: {
    title: "아직 매출 기록이 없어요",
    description: "매출을 입력하면 추이가 그려져요",
  },
  dashboardCategories: {
    title: "이번 달 지출이 없어요",
    description: "지출을 입력하면 카테고리별로 보여드려요",
  },
  dashboardLowStock: {
    title: "재고가 모두 충분해요",
    description: "최소 수량보다 적어지면 여기에 알려드려요",
  },
  dashboardActivity: {
    title: "아직 운영 기록이 없어요",
    description: "입력하거나 마감하면 여기에 쌓여요",
  },
  sales: { title: "아직 매출 기록이 없어요", description: "오늘 첫 매출을 입력해 보세요" },
  salesFiltered: { title: "이 기간에는 매출이 없어요", description: "기간을 바꿔 보세요" },
  expenses: { title: "아직 지출 기록이 없어요", description: "오늘 쓴 비용을 기록해 보세요" },
  expensesFiltered: {
    title: "조건에 맞는 지출이 없어요",
    description: "기간이나 카테고리를 바꿔 보세요",
  },
  inventory: {
    title: "아직 등록한 품목이 없어요",
    description: "자주 확인하는 재료부터 등록해 보세요",
  },
  inventoryLowStock: {
    title: "재고 부족 품목이 없어요",
    description: "모든 품목이 최소 수량 이상이에요",
  },
  stockPicker: {
    title: "등록한 품목이 없어요",
    description: "먼저 재고 화면에서 품목을 추가해 주세요",
  },
  closingNoRecords: {
    title: "오늘 입력한 기록이 없어요",
    description: "기록이 없어도 마감할 수 있어요",
  },
} as const;

/** 토스트 (UX-WRITING 8). 성공은 `role="status"`, 오류 토스트는 `ERR.*`를 그대로 써요. 수량·날짜는 포맷한 문자열을 받아요 */
export const TOAST = {
  sale: {
    created: "매출을 저장했어요",
    updated: "매출을 수정했어요",
    deleted: "매출을 삭제했어요",
  },
  expense: {
    created: "지출을 저장했어요",
    updated: "지출을 수정했어요",
    deleted: "지출을 삭제했어요",
  },
  stock: {
    /** delta는 단위까지 포맷한 문자열 (예: "3L") */
    increased: (name: string, delta: string) => `${name} 수량을 ${delta} 늘렸어요`,
    decreased: (name: string, delta: string) => `${name} 수량을 ${delta} 줄였어요`,
  },
  item: {
    created: "품목을 추가했어요",
    updated: "품목을 수정했어요",
    deleted: "품목을 삭제했어요",
  },
  closing: {
    /** date는 "12월 18일" 형식 */
    closed: (date: string) => `${date}을 마감했어요`,
    reopened: "마감을 다시 열었어요",
  },
  category: {
    created: "카테고리를 추가했어요",
    updated: "카테고리 이름을 바꿨어요",
    deleted: "카테고리를 삭제했어요",
  },
  fixedCost: {
    created: "고정비를 추가했어요",
    updated: "고정비를 수정했어요",
    deleted: "고정비를 삭제했어요",
  },
  store: { updated: "매장 정보를 저장했어요" },
} as const;

/** 확인 다이얼로그 (UX-WRITING 9). 제목은 질문, 본문은 결과 설명 */
export const CONFIRM = {
  deleteSale: { title: "이 매출을 삭제할까요?", description: "삭제하면 되돌릴 수 없어요" },
  deleteExpense: { title: "이 지출을 삭제할까요?", description: "삭제하면 되돌릴 수 없어요" },
  deleteItem: (name: string) => ({
    title: `${name} 품목을 삭제할까요?`,
    description: "목록에서 사라져요. 지난 기록은 그대로 남아요",
  }),
  deleteCategory: (name: string) => ({
    title: `${name} 카테고리를 삭제할까요?`,
    description: "새 지출에는 쓸 수 없어요. 지난 지출에는 이름이 그대로 남아요",
  }),
  deleteFixedCost: (name: string) => ({
    title: `${name} 고정비를 삭제할까요?`,
    description: "목록에서 사라져요. 지출 기록에는 영향이 없어요",
  }),
  /** date는 "12월 18일" 형식 */
  reopen: (date: string) => ({
    title: "마감을 다시 열까요?",
    description: `다시 열면 ${date} 기록을 수정할 수 있어요. 수정한 뒤에는 다시 마감해 주세요`,
  }),
  /** 확인 버튼은 "닫기"(`BTN.close`), 취소 자리는 "계속 입력"(`BTN.keepEditing`) */
  discardSheet: {
    title: "입력한 내용을 닫을까요?",
    description: "지금 닫으면 입력한 내용이 사라져요",
  },
} as const;

/** 값이 바뀌었을 때 스크린 리더에 알리는 문구 (DASHBOARD 13). 금액은 `formatWon` 문자열 */
export const ANNOUNCE = {
  todaySales: (amount: string) => `오늘 매출이 ${amount}으로 바뀌었어요`,
  todayExpenses: (amount: string) => `오늘 지출이 ${amount}으로 바뀌었어요`,
} as const;

/** 매출 화면·매출 폼 (SALES 6 · QUICK-ENTRY 7). 금액은 `formatWon` 문자열, 날짜는 포맷한 문자열을 받아요 */
export const SALES = {
  title: "매출",
  editTitle: "매출 수정",
  loadError: "매출을 불러오지 못했어요",
  period: {
    label: "기간",
    thisMonth: "이번 달",
    lastMonth: "지난 달",
    custom: "직접 선택",
    from: "시작일",
    to: "종료일",
  },
  /** "12월 1일 ~ 12월 18일 매출" */
  periodTotal: (range: string) => `${range} 매출`,
  announceTotal: (amount: string) => `이 기간 매출은 ${amount}이에요`,
  /** 행 aria-label: "12월 18일 매출 150,000원, 카드 120,000원 현금 30,000원. 수정" */
  rowLabel: (date: string, amount: string, detail: string) =>
    `${date} 매출 ${amount}${detail ? `, ${detail}` : ""}. 수정`,
  form: {
    date: "날짜",
    total: "합계",
    memo: "메모(선택)",
    addMemo: "메모 추가",
    memoPlaceholder: "예) 점심 장사",
    todaySoFar: (amount: string) => `오늘 지금까지 ${amount}`,
    daySoFar: (date: string, amount: string) => `${date}은 ${amount}`,
    totalAnnounce: (amount: string) => `합계 ${amount}`,
  },
} as const;

export const TEXT = {
  /** TEXT.dayClosed.link */
  dayClosedLink: "마감 화면으로",
  closedNotice: "오늘 기록은 수정할 수 없어요",
} as const;

/** ＋입력 시트 (QUICK-ENTRY 7) */
export const QUICK = {
  title: "입력하기",
  sale: { title: "매출 입력", description: "카드·현금·계좌이체·배달앱" },
  expense: { title: "지출 입력", description: "재료비·인건비 등" },
  stock: { title: "재고 조정", description: "수량 늘리기·줄이기" },
  /** 슬롯(폼) 자리표시. 각 슬라이스가 실제 폼으로 바꿔요 */
  placeholder: "곧 입력할 수 있어요",
} as const;

/** 재고 화면·재고 조정 폼 (INVENTORY 6, QUICK-ENTRY 7). 수량은 `formatQuantity`로 단위까지 포맷한 문자열 */
export const STOCK = {
  title: "재고",
  loadError: "재고를 불러오지 못했어요",
  summaryTotal: (count: number) => `전체 ${count}개 품목`,
  count: (count: number) => `${count}개`,
  filter: { label: "보기", all: "전체", lowStock: "재고 부족" },
  direction: { label: "조정 방향", decrease: "줄이기", increase: "늘리기" },
  current: (quantity: string) => `현재 ${quantity}`,
  after: (quantity: string) => `조정 후 ${quantity}`,
  quantityLabel: "수량",
  /** 조정 결과 라이브 영역 (INVENTORY 7), 예) "우유 2L" */
  announce: (name: string, quantity: string) => `${name} ${quantity}`,
  stepper: {
    decrease: (name: string, unit: string) => `${name} 1${unit} 줄이기`,
    increase: (name: string, unit: string) => `${name} 1${unit} 늘리기`,
    /** 수량 버튼: 눌러서 직접 조정해요 */
    adjust: (name: string, quantity: string) => `${name} ${quantity}, 직접 조정`,
    edit: (name: string) => `${name} 품목 수정`,
    cannotDecrease: "0 미만으로 줄일 수 없어요",
  },
  picker: {
    label: "품목",
    placeholder: "품목 이름으로 찾기",
    noMatch: "찾는 품목이 없어요",
    change: "다른 품목",
  },
  item: {
    createTitle: "품목 추가",
    editTitle: "품목 수정",
    name: "품목 이름",
    unit: "단위",
    quantity: "현재 수량",
    minQuantity: "최소 수량",
    namePlaceholder: "예) 우유",
  },
} as const;

export const NAV = {
  home: "홈",
  dashboard: "대시보드",
  records: "기록",
  /** 모바일 기록 탭의 매출|지출 전환 이름 (보조기술용) */
  recordsSwitch: "기록 종류",
  sales: "매출",
  expenses: "지출",
  inventory: "재고",
  closing: "마감",
  settings: "설정",
} as const;

/** 마감 화면 (CLOSING 7). UX-WRITING의 `TEXT.closing.*` 문구도 여기 모았어요. 금액은 `formatWon` 문자열을 받아요 */
export const CLOSING = {
  title: "마감",
  loadError: "마감 정보를 불러오지 못했어요",
  prevDay: "이전 날",
  nextDay: "다음 날",
  date: "날짜",
  /** 카드 1 제목: "오늘 합계" / "12월 17일 합계" */
  totalsTitle: (day: string) => `${day} 합계`,
  cashTitle: "현금 시재",
  memoTitle: "메모",
  salesTotal: "매출 합계",
  expenseTotal: "지출 합계",
  startingCash: "시작 시재",
  cashSales: "+ 현금 매출",
  cashExpected: "예상 현금",
  cashCounted: "실제 현금",
  cashDiff: "차액",
  /** TEXT.closing.noteHelp */
  noteHelp: "차액이 있으면 이유를 남겨 두세요",
  /** TEXT.closing.diff.* — abs는 부호 없는 금액 문자열 */
  diff: {
    zero: "현금이 딱 맞아요",
    minus: (abs: string) => `${abs} 부족해요`,
    plus: (abs: string) => `${abs} 남아요`,
  },
  /** TEXT.closing.closedAt: "12월 18일 오후 11:00에 마감했어요" */
  closedAt: (date: string, time: string) => `${date} ${time}에 마감했어요`,
  /** TEXT.closing.cashNotice */
  cashNotice: "현금 지출은 예상 현금에 반영하지 않아요",
  /** 지난 날짜의 빈 상태 제목 (오늘은 `EMPTY.closingNoRecords`): "12월 10일에 입력한 기록이 없어요" */
  noRecordsOn: (day: string) => `${day}에 입력한 기록이 없어요`,
  /** 차액 라이브 영역 (CLOSING 8): "차액 2,000원 부족해요" / "예상 현금 132,000원" */
  announceDiff: (text: string) => `차액 ${text}`,
  announceExpected: (amount: string) => `예상 현금 ${amount}`,
} as const;

/** 받침이 있으면 "을", 없으면 "를" (한글이 아니면 "을(를)") */
function objectParticle(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return "을(를)";
  return code % 28 === 0 ? "를" : "을";
}

/** 설정 화면 (SETTINGS 6). 카테고리 이름·순서는 포맷한 값을 받아요 */
export const SETTINGS = {
  loadError: "설정을 불러오지 못했어요",
  cards: {
    store: "매장 정보",
    categories: "지출 카테고리",
    fixedCosts: "월 고정비",
    account: "계정",
  },
  label: {
    name: "매장 이름",
    businessType: "업종",
    taxType: "과세 유형",
    defaultStartingCash: "기본 시작 시재",
    newCategory: "새 카테고리 이름",
    renameCategory: "카테고리 이름",
    fixedCostName: "고정비 이름",
    fixedCostAmount: "월 금액",
  },
  taxTypeHint: "사업자등록증에서 확인할 수 있어요",
  startingCashHint: "마감할 때 시작 시재에 미리 채워져요",
  categoriesHint: "세금계산서나 카드 전표를 받는 지출은 부가세 공제 대상을 켜 주세요",
  fixedCostsHint:
    "매달 나가는 돈을 적어 주세요. 지출에 따로 적는 돈은 빼고 넣어 주세요. 두 번 빠져요",
  defaultBadge: "기본",
  logout: "로그아웃",
  category: {
    moveUp: (name: string) => `${name} 위로 이동`,
    moveDown: (name: string) => `${name} 아래로 이동`,
    rename: (name: string) => `${name} 이름 수정`,
    saveRename: (name: string) => `${name} 이름 저장`,
    cancelRename: (name: string) => `${name} 이름 수정 취소`,
    delete: (name: string) => `${name} 삭제`,
    vatDeductible: "부가세 공제 대상",
    vatDeductibleOf: (name: string) => `${name} 부가세 공제 대상`,
    list: "지출 카테고리 목록",
    /** order는 1부터 */
    moved: (name: string, order: number) =>
      `${name}${objectParticle(name)} ${order}번째로 옮겼어요`,
  },
  fixedCost: {
    list: "월 고정비 목록",
    empty: "등록한 고정비가 없어요",
    namePlaceholder: "예) 인터넷·전화",
    edit: (name: string) => `${name} 수정`,
    delete: (name: string) => `${name} 삭제`,
  },
} as const;

/**
 * 로그인·가입 (AUTH 6, UX-WRITING `TEXT.auth.*` `BTN.login` `BTN.signup` `BTN.showPassword`).
 * 다른 슬라이스와 겹치지 않게 인증 문구는 이 블록에 모아요.
 */
export const AUTH = {
  login: {
    title: "로그인",
    sub: "이메일과 비밀번호를 입력해 주세요",
    submit: "로그인",
    toSignupQuestion: "처음이세요?",
    toSignup: "가입하기",
    demo: "가입 없이 둘러보기",
    demoHint: "예시 매장을 보기만 할 수 있어요",
    demoUnavailable: "지금은 둘러볼 수 없어요. 가입하고 시작해 주세요",
  },
  /** 둘러보기(읽기 전용 데모 세션) 중 앱 위쪽 안내 띠 */
  demoBanner: {
    text: "둘러보기 중이에요. 저장은 되지 않아요",
    signup: "가입하기",
  },
  signup: {
    title: "가입하기",
    sub: "매장 정보만 알려주시면 바로 시작할 수 있어요",
    submit: "가입하기",
    toLoginQuestion: "이미 계정이 있어요.",
    toLogin: "로그인",
  },
  field: {
    email: "이메일",
    emailPlaceholder: "owner@example.com",
    password: "비밀번호",
    passwordHint: "8자 이상",
    storeName: "매장 이름",
    storeNamePlaceholder: "예) 민지네 카페",
    businessType: "업종",
  },
  showPassword: "비밀번호 보기",
  hidePassword: "비밀번호 숨기기",
  checking: "로그인 상태를 확인하고 있어요",
} as const;
