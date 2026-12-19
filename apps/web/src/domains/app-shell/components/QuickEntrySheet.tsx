"use client";

import { ChevronRight, Package, Receipt, TrendingUp } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";

import { AddExpenseForm } from "@/domains/expenses";
import { AdjustStockForm } from "@/domains/inventory";
import { AddSaleForm } from "@/domains/sales";
import { BTN, CONFIRM, QUICK } from "@/shared/config";
import { useBusinessDate } from "@/shared/lib";
import { ConfirmDialog, ListItem, Sheet } from "@/shared/ui";

import { type QuickEntryType, useQuickEntryStore } from "../model/quick-entry.store";

const TITLES: Record<QuickEntryType, string> = {
  sale: QUICK.sale.title,
  expense: QUICK.expense.title,
  stock: QUICK.stock.title,
};

const ICON_CLASS = "size-5";

/**
 * ＋입력 시트 (QUICK-ENTRY). `AppShell`에서 한 번만 그려요. 모바일은 바텀시트, 데스크탑은 다이얼로그.
 * 1단계에서 종류를 고르고, 2단계에서 각 도메인의 폼(슬롯)을 그려요. 폼 계약은 QUICK-ENTRY.md "슬롯 계약".
 * 제목·이전·닫기·입력값 버리기 확인·포커스 복귀는 이 쉘이 맡고, 저장·검증·DAY_CLOSED는 폼이 맡아요.
 */
export function QuickEntrySheet() {
  const { isOpen, type, date, itemId, canGoBack, lastExpenseCategoryId } = useQuickEntryStore(
    useShallow((s) => ({
      isOpen: s.isOpen,
      type: s.type,
      date: s.date,
      itemId: s.itemId,
      canGoBack: s.canGoBack,
      lastExpenseCategoryId: s.lastExpenseCategoryId,
    })),
  );
  const { selectType, back, close, setLastExpenseCategoryId } = useQuickEntryStore(
    useShallow((s) => ({
      selectType: s.selectType,
      back: s.back,
      close: s.close,
      setLastExpenseCategoryId: s.setLastExpenseCategoryId,
    })),
  );
  const today = useBusinessDate();
  const [dirty, setDirty] = useState(false);
  // 입력값이 있을 때 닫기·이전을 누르면 무엇을 하려던 건지 기억해 확인을 물어요
  const [pending, setPending] = useState<"close" | "back" | null>(null);
  // 폼 안의 링크(예: DAY_CLOSED 안내의 "마감 화면으로")로 다른 화면에 가면 시트를 닫아요.
  // 라우터(외부 상태)의 변화를 스토어에 알리는 것이라 effect예요
  const pathname = usePathname();
  const lastPathname = useRef(pathname);
  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    setDirty(false);
    setPending(null);
    close();
  }, [pathname, close]);

  const finish = () => {
    setDirty(false);
    setPending(null);
    close();
  };
  const goBack = () => {
    setDirty(false);
    setPending(null);
    back();
  };
  const requestClose = () => (dirty ? setPending("close") : finish());
  const requestBack = () => (dirty ? setPending("back") : goBack());
  const confirmDiscard = () => (pending === "back" ? goBack() : finish());

  const formDate = date ?? today;
  const title = type ? TITLES[type] : QUICK.title;

  return (
    <>
      <Sheet
        open={isOpen}
        onClose={requestClose}
        title={title}
        onBack={type !== null && canGoBack ? requestBack : undefined}
        body={type ? "fill" : "scroll"}
      >
        {type === null ? (
          <ul>
            <ListItem
              icon={<TrendingUp className={ICON_CLASS} aria-hidden />}
              iconTone="primary"
              title={QUICK.sale.title}
              description={QUICK.sale.description}
              trailing={<ChevronRight className="text-text-muted size-5" aria-hidden />}
              onSelect={() => selectType("sale")}
            />
            <ListItem
              icon={<Receipt className={ICON_CLASS} aria-hidden />}
              iconTone="expense"
              title={QUICK.expense.title}
              description={QUICK.expense.description}
              trailing={<ChevronRight className="text-text-muted size-5" aria-hidden />}
              onSelect={() => selectType("expense")}
            />
            <ListItem
              icon={<Package className={ICON_CLASS} aria-hidden />}
              iconTone="warning"
              title={QUICK.stock.title}
              description={QUICK.stock.description}
              trailing={<ChevronRight className="text-text-muted size-5" aria-hidden />}
              onSelect={() => selectType("stock")}
            />
          </ul>
        ) : type === "sale" ? (
          <AddSaleForm
            key="sale"
            date={formDate}
            onDone={finish}
            onCancel={requestClose}
            onDirtyChange={setDirty}
          />
        ) : type === "expense" ? (
          <AddExpenseForm
            key="expense"
            date={formDate}
            defaultCategoryId={lastExpenseCategoryId}
            onDone={({ categoryId }) => {
              setLastExpenseCategoryId(categoryId);
              finish();
            }}
            onCancel={requestClose}
            onDirtyChange={setDirty}
          />
        ) : (
          <AdjustStockForm
            key={`stock-${itemId ?? ""}`}
            itemId={itemId ?? undefined}
            onDone={finish}
            onCancel={requestClose}
            onDirtyChange={setDirty}
          />
        )}
      </Sheet>
      <ConfirmDialog
        open={pending !== null}
        title={CONFIRM.discardSheet.title}
        description={CONFIRM.discardSheet.description}
        confirmLabel={BTN.close}
        cancelLabel={BTN.keepEditing}
        tone="primary"
        onConfirm={confirmDiscard}
        onCancel={() => setPending(null)}
      />
    </>
  );
}
