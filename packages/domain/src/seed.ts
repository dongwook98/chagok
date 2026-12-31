import type {
  Activity,
  Closing,
  Expense,
  ExpenseCategory,
  FixedCost,
  InventoryItem,
  InventoryUnit,
  IsoDate,
  SalesEntry,
  StockAdjustment,
} from "@chagok/contracts";
import {
  type DEFAULT_EXPENSE_CATEGORIES,
  INVENTORY_UNIT_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from "@chagok/contracts";

import { addDays, dayOfWeek, todayKst } from "./date";
import { formatWon } from "./format";
import { defaultExpenseCategories } from "./rules/expense-categories";
import type { SeedData } from "./seed-data";

/** 같은 날짜면 같은 데이터가 나오게 하는 고정 시드 */
const SEED = 20261218;
const SEED_DAYS = 30;
/** 매출 없이 쉰 날 (오늘로부터 며칠 전) */
const ZERO_SALES_OFFSET = 3;
/** 마감을 깜빡한 날 */
const UNCLOSED_OFFSETS = [14];
/** 마감했다가 다시 연 날 */
const REOPENED_OFFSET = 6;
const STARTING_CASH = 50_000;
/**
 * 데모에서 "오늘의 한 줄" 카드가 어느 날짜에 시드해도 보이게 고정한 값 (규칙은 insights.ts).
 * 시드한 날은 두 문장이 나와요. 자정이 지나 다시 시드하기 전까지는 매출 비교가 빠지고 마감 차액만 남아요.
 * 어제 매출은 지난 같은 요일 평균의 1.3배, 최근 마감 5번(쉰 날·다시 연 날 제외) 중 3번은 현금이 모자라요.
 */
const YESTERDAY_SALES_RATIO = 1.3;
const RECENT_CASH_DIFFS = new Map([
  [1, -1000],
  [2, -2000],
  [4, 0],
  [5, -1000],
  [7, 0],
]);

/** mulberry32. 같은 seed면 같은 수열이에요 */
function createRng(seed: number) {
  let a = seed;
  const next = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    /** min 이상 max 이하 정수 */
    int: (min: number, max: number): number => min + Math.floor(next() * (max - min + 1)),
    chance: (p: number): boolean => next() < p,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
  };
}

function monthDay(iso: IsoDate): string {
  const [, month = "1", day = "1"] = iso.split("-");
  return `${Number(month)}월 ${Number(day)}일`;
}

/** KST 날짜·시각 → UTC ISO 타임스탬프 */
function kstTimestamp(date: IsoDate, hour: number, minute = 0): string {
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return new Date(`${date}T${hh}:${mm}:00+09:00`).toISOString();
}

/** `now`보다 `minutes`분 전. 자정 직후에 시드해도 어제로 넘어가지 않게 오늘 KST 00:00 이후로 맞춰요 */
function agoTimestamp(now: Date, minutes: number): string {
  const midnight = new Date(`${todayKst(now)}T00:00:00+09:00`).getTime();
  return new Date(Math.max(now.getTime() - minutes * 60_000, midnight)).toISOString();
}

function createCategories(): ExpenseCategory[] {
  return defaultExpenseCategories().map((category, index) => ({
    id: `c_${index + 1}`,
    ...category,
  }));
}

/** 방금 가입한 새 매장: 기본 카테고리만 있고 나머지는 비어 있어요 */
export function createEmptyDb(): SeedData {
  return {
    store: {
      id: "s_1",
      name: "내 매장",
      businessType: "cafe",
      taxType: "unknown",
      defaultStartingCash: 0,
    },
    expenseCategories: createCategories(),
    fixedCosts: [],
    salesEntries: [],
    expenses: [],
    inventoryItems: [],
    stockAdjustments: [],
    closings: [],
    activities: [],
    archived: { expenseCategories: [], inventoryItems: [], fixedCosts: [] },
  };
}

function salesSummary(entry: SalesEntry): string {
  const used = PAYMENT_METHODS.filter((method) => entry[method] > 0);
  const [only] = used;
  if (used.length === 1 && only) {
    return `${PAYMENT_METHOD_LABELS[only]} 매출 ${formatWon(entry[only])}을 입력했어요`;
  }
  return `매출 ${formatWon(entry.total)}을 입력했어요`;
}

/** 하루 매출 합계가 `target`에 가깝도록 결제수단별 금액을 같은 비율로 조정해요 */
function scaleEntries(entries: SalesEntry[], target: number): SalesEntry[] {
  const ratio = target / entries.reduce((sum, entry) => sum + entry.total, 0);
  const scale = (amount: number, unit: number) => Math.round((amount * ratio) / unit) * unit;
  return entries.map((entry) => {
    const card = scale(entry.card, 100);
    const cash = scale(entry.cash, 1000);
    const transfer = scale(entry.transfer, 1000);
    const delivery = scale(entry.delivery, 1000);
    return { ...entry, card, cash, transfer, delivery, total: card + cash + transfer + delivery };
  });
}

type ItemSeed = {
  name: string;
  unit: InventoryUnit;
  quantity: number;
  minQuantity: number;
  /** 최근 조정 (며칠 전, 증감량). 조정 후 수량이 현재 수량이에요 */
  adjust?: { daysAgo: number; delta: number };
};

/** 8개 중 4개가 재고 부족. 설탕은 수량 = 최소 수량이라 부족이 아니에요 */
const ITEM_SEEDS: ItemSeed[] = [
  { name: "우유", unit: "L", quantity: 2, minQuantity: 5, adjust: { daysAgo: 0, delta: -3 } },
  { name: "원두", unit: "kg", quantity: 1.5, minQuantity: 4, adjust: { daysAgo: 1, delta: -2 } },
  { name: "휘핑크림", unit: "L", quantity: 0.8, minQuantity: 1 },
  {
    name: "일회용 컵",
    unit: "ea",
    quantity: 120,
    minQuantity: 200,
    adjust: { daysAgo: 2, delta: -80 },
  },
  { name: "설탕", unit: "kg", quantity: 3, minQuantity: 3 },
  { name: "시럽", unit: "ea", quantity: 9, minQuantity: 4 },
  { name: "밀가루", unit: "kg", quantity: 12.5, minQuantity: 10 },
  { name: "버터", unit: "kg", quantity: 4.25, minQuantity: 2 },
];

/**
 * 데모의 월 고정비. 월세·전기·수도는 이미 시드 지출에 있어서 일부러 빼요 (고정비와 지출에 둘 다 넣으면 두 번 빠져요).
 */
const FIXED_COST_SEEDS: Omit<FixedCost, "id">[] = [
  { name: "인터넷·전화", amount: 44_000 },
  { name: "화재보험", amount: 30_000 },
  { name: "포스기 대여", amount: 33_000 },
];

const INGREDIENT_MEMOS = ["원두", "우유", "과일", "시럽", "빵 재료", "얼음"] as const;

/**
 * 작은 카페의 최근 30일 데이터. `todayKst(now)` 기준이고 난수는 고정 시드라서
 * 같은 날 다시 시작하면 같은 값이에요. 오늘은 마감 전(`open`)이에요.
 */
export function createSeedDb(now: Date): SeedData {
  const today = todayKst(now);
  const rng = createRng(SEED);
  const db = createEmptyDb();
  db.store = {
    id: "s_1",
    name: "민지네 카페",
    businessType: "cafe",
    taxType: "general",
    defaultStartingCash: STARTING_CASH,
  };
  db.fixedCosts = FIXED_COST_SEEDS.map((cost, index) => ({ id: `fc_${index + 1}`, ...cost }));

  const categoryByName = new Map(db.expenseCategories.map((c) => [c.name, c] as const));
  const activities: Omit<Activity, "id">[] = [];
  let saleSeq = 0;
  let expenseSeq = 0;

  const addExpense = (
    date: IsoDate,
    categoryName: (typeof DEFAULT_EXPENSE_CATEGORIES)[number],
    amount: number,
    memo: string | null,
    createdAt: string,
  ) => {
    const category = categoryByName.get(categoryName);
    if (!category) return;
    expenseSeq += 1;
    const expense: Expense = {
      id: `ex_${expenseSeq}`,
      businessDate: date,
      categoryId: category.id,
      categoryName: category.name,
      amount,
      memo,
      createdAt,
      updatedAt: createdAt,
    };
    db.expenses.push(expense);
    activities.push({
      type: "expense.created",
      summary: `${category.name} 지출 ${formatWon(amount)}을 입력했어요`,
      refId: expense.id,
      createdAt,
    });
  };

  for (let daysAgo = SEED_DAYS - 1; daysAgo >= 0; daysAgo -= 1) {
    const date = addDays(today, -daysAgo);
    const weekday = dayOfWeek(date);
    const isWeekend = weekday === 0 || weekday === 6;
    const dayOfMonth = Number(date.slice(8));
    const isToday = daysAgo === 0;
    if (daysAgo === ZERO_SALES_OFFSET) continue; // 쉰 날: 매출·지출·마감이 없어요

    // 매출: 오전·점심(주말·평일 저녁 포함). 오늘은 지금까지 입력한 두 건
    const slots = isToday
      ? [{ at: agoTimestamp(now, 200) }, { at: agoTimestamp(now, 45) }]
      : [
          { at: kstTimestamp(date, 10, rng.int(0, 59)) },
          { at: kstTimestamp(date, 13, rng.int(0, 59)) },
          ...(isWeekend || rng.chance(0.4) ? [{ at: kstTimestamp(date, 19, rng.int(0, 59)) }] : []),
        ];
    const scale = isWeekend ? 1.4 : 1;
    let dayEntries: SalesEntry[] = slots.map(({ at }) => {
      const card = Math.round((rng.int(25, 90) * 1000 * scale) / 100) * 100;
      const cash = rng.chance(0.85) ? rng.int(8, 40) * 1000 : 0;
      const transfer = rng.chance(0.3) ? rng.int(10, 30) * 1000 : 0;
      const delivery = rng.chance(0.4) ? rng.int(15, 60) * 1000 : 0;
      saleSeq += 1;
      return {
        id: `sl_${saleSeq}`,
        businessDate: date,
        card,
        cash,
        transfer,
        delivery,
        total: card + cash + transfer + delivery,
        memo: null,
        createdAt: at,
        updatedAt: at,
      };
    });
    if (daysAgo === 1) {
      const sameWeekdays = [1, 2, 3, 4].map((week) => addDays(date, -7 * week));
      const baseline = db.salesEntries
        .filter((entry) => sameWeekdays.includes(entry.businessDate))
        .reduce((sum, entry) => sum + entry.total, 0);
      dayEntries = scaleEntries(
        dayEntries,
        (baseline / sameWeekdays.length) * YESTERDAY_SALES_RATIO,
      );
    }
    for (const entry of dayEntries) {
      db.salesEntries.push(entry);
      activities.push({
        type: "sale.created",
        summary: salesSummary(entry),
        refId: entry.id,
        createdAt: entry.createdAt,
      });
    }

    // 지출: 재료비는 월·수·금(+어제·오늘), 인건비는 월요일, 월세 1일, 공과금 10일, 나머지는 가끔
    const expenseAt = isToday ? agoTimestamp(now, 120) : kstTimestamp(date, 9, rng.int(0, 30));
    const needsIngredients = weekday === 1 || weekday === 3 || weekday === 5 || daysAgo <= 1;
    if (needsIngredients || rng.chance(0.2)) {
      const amount = isToday ? 85_000 : rng.int(40, 150) * 1000;
      addExpense(date, "재료비", amount, rng.pick(INGREDIENT_MEMOS), expenseAt);
    }
    if (weekday === 1) addExpense(date, "인건비", 120_000, "주말 아르바이트", expenseAt);
    if (dayOfMonth === 1) addExpense(date, "임대료", 700_000, "월세", expenseAt);
    if (dayOfMonth === 10)
      addExpense(date, "공과금", rng.int(12, 18) * 10_000, "전기·수도", expenseAt);
    if (rng.chance(0.15)) addExpense(date, "소모품", rng.int(8, 30) * 1000, "컵·빨대", expenseAt);
    if (rng.chance(0.05)) addExpense(date, "기타", rng.int(5, 20) * 1000, null, expenseAt);

    // 마감: 지난 날은 대부분 마감했고 오늘은 마감 전이에요
    if (isToday || UNCLOSED_OFFSETS.includes(daysAgo)) continue;
    const cash = dayEntries.reduce((sum, entry) => sum + entry.cash, 0);
    const cashExpected = STARTING_CASH + cash;
    // 고정한 날도 난수는 뽑아서 다른 날의 값이 밀리지 않게 해요
    const randomDiff = rng.pick([0, 0, 0, -1000, -2000, 500]);
    const cashCounted = cashExpected + (RECENT_CASH_DIFFS.get(daysAgo) ?? randomDiff);
    const closedAt = kstTimestamp(date, 22, 0);
    const reopened = daysAgo === REOPENED_OFFSET;
    const closing: Closing = {
      date,
      status: reopened ? "reopened" : "closed",
      salesByMethod: {
        card: dayEntries.reduce((sum, entry) => sum + entry.card, 0),
        cash,
        transfer: dayEntries.reduce((sum, entry) => sum + entry.transfer, 0),
        delivery: dayEntries.reduce((sum, entry) => sum + entry.delivery, 0),
      },
      expenseTotal: db.expenses
        .filter((expense) => expense.businessDate === date)
        .reduce((sum, expense) => sum + expense.amount, 0),
      startingCash: STARTING_CASH,
      cashExpected,
      cashCounted,
      cashDiff: cashCounted - cashExpected,
      memo: null,
      closedAt,
      reopenedAt: reopened ? kstTimestamp(addDays(date, 1), 9, 30) : null,
    };
    db.closings.push(closing);
    activities.push({
      type: "day.closed",
      summary: `${monthDay(date)}을 마감했어요`,
      refId: date,
      createdAt: closedAt,
    });
    if (closing.reopenedAt) {
      activities.push({
        type: "day.reopened",
        summary: `${monthDay(date)} 마감을 다시 열었어요`,
        refId: date,
        createdAt: closing.reopenedAt,
      });
    }
  }

  // 재고: 품목은 30일 전에 만들고, 일부는 최근에 조정했어요
  const itemCreatedAt = kstTimestamp(addDays(today, -(SEED_DAYS - 1)), 9, 0);
  ITEM_SEEDS.forEach((seed, index) => {
    const id = `i_${index + 1}`;
    const adjustAt = seed.adjust
      ? seed.adjust.daysAgo === 0
        ? agoTimestamp(now, 60)
        : kstTimestamp(addDays(today, -seed.adjust.daysAgo), 18, 20)
      : null;
    const item: InventoryItem = {
      id,
      name: seed.name,
      unit: seed.unit,
      quantity: seed.quantity,
      minQuantity: seed.minQuantity,
      isLow: Math.round(seed.quantity * 100) < Math.round(seed.minQuantity * 100),
      updatedAt: adjustAt ?? itemCreatedAt,
    };
    db.inventoryItems.push(item);
    activities.push({
      type: "item.created",
      summary: `${seed.name} 품목을 추가했어요`,
      refId: id,
      createdAt: itemCreatedAt,
    });
    if (seed.adjust && adjustAt) {
      const adjustment: StockAdjustment = {
        id: `adj_${db.stockAdjustments.length + 1}`,
        itemId: id,
        delta: seed.adjust.delta,
        quantityAfter: seed.quantity,
        createdAt: adjustAt,
      };
      db.stockAdjustments.push(adjustment);
      const verb = seed.adjust.delta < 0 ? "줄였어요" : "늘렸어요";
      activities.push({
        type: "stock.adjusted",
        summary: `${seed.name} 재고를 ${Math.abs(seed.adjust.delta)}${INVENTORY_UNIT_LABELS[seed.unit]} ${verb}`,
        refId: id,
        createdAt: adjustAt,
      });
    }
  });

  // 운영 기록은 오래된 순으로 id를 매겨요 (같은 시각이면 먼저 쌓은 것이 작은 번호)
  db.activities = activities
    .map((activity, order) => ({ activity, order }))
    .sort((a, b) => a.activity.createdAt.localeCompare(b.activity.createdAt) || a.order - b.order)
    .map(({ activity }, index) => ({ ...activity, id: `a_${index + 1}` }));

  return db;
}
