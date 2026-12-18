/**
 * 화면 문구 상수. 기준은 docs/UX-WRITING.md이고, 키 이름도 그 문서를 따라요.
 * 문구를 바꿀 때는 UX-WRITING을 먼저 고치고 여기를 맞춰요.
 */

export const BTN = {
  retry: "다시 시도",
  addSale: "매출 입력",
  addExpense: "지출 입력",
  viewAll: "모두 보기",
  showMore: "더 보기",
  goClosing: "마감하러 가기",
  quickEntry: "입력",
} as const;

export const ERR = {
  INTERNAL: "문제가 생겼어요. 잠시 후 다시 시도해 주세요",
  NETWORK: "연결이 불안정해요. 인터넷 연결을 확인하고 다시 시도해 주세요",
} as const;

export const LABEL = {
  closing: { open: "마감 전", closed: "마감했어요", reopened: "다시 열었어요" },
  lowStock: "재고 부족",
  lowStockRemaining: (quantity: string) => `${quantity} 남았어요`,
  lowStockMin: (quantity: string) => `최소 ${quantity}`,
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
} as const;

/** 값이 바뀌었을 때 스크린 리더에 알리는 문구 (DASHBOARD 13). 금액은 `formatWon` 문자열 */
export const ANNOUNCE = {
  todaySales: (amount: string) => `오늘 매출이 ${amount}으로 바뀌었어요`,
  todayExpenses: (amount: string) => `오늘 지출이 ${amount}으로 바뀌었어요`,
} as const;

export const TEXT = {
  /** TEXT.dayClosed.link */
  dayClosedLink: "마감 화면으로",
  closedNotice: "오늘 기록은 수정할 수 없어요",
} as const;

export const NAV = {
  home: "홈",
  dashboard: "대시보드",
  records: "기록",
  sales: "매출",
  expenses: "지출",
  inventory: "재고",
  closing: "마감",
  settings: "설정",
} as const;
