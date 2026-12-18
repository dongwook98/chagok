"use client";

import { useIsMutating, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { BTN, QUICK, STOCK } from "@/shared/config";
import { AsyncBoundary, Button, LoadingState } from "@/shared/ui";

import { inventoryQueries } from "../api/inventory.queries";
import { type InventoryFilter, parseInventoryFilter } from "../model/inventory-list";
import { AdjustStockForm } from "./AdjustStockForm";
import { GuardedSheet } from "./GuardedSheet";
import { InventoryList } from "./InventoryList";
import { ItemForm } from "./ItemForm";

type SheetState =
  { type: "adjust"; itemId: string } | { type: "create" } | { type: "edit"; itemId: string } | null;

/**
 * `/inventory` 화면 (INVENTORY.md). `page.tsx`가 `prefetchInventoryScreen`으로 전체 목록을 서버에서 불러와 hydrate해요.
 * - 필터는 URL `?filter=lowStock` (대시보드 "모두 보기"가 이 주소로 와요). 바꾸면 주소만 바꿔요 (`replace`, 스크롤 유지)
 * - 시트 3종: 수량 직접 조정(＋입력 시트와 같은 `AdjustStockForm`) · 품목 추가 · 품목 수정. 열림은 화면 UI 상태라 `useState`예요
 */
export function InventoryScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filter = parseInventoryFilter(searchParams.get("filter"));
  const [sheet, setSheet] = useState<SheetState>(null);
  const close = () => setSheet(null);
  // 재고 조정 저장 중에는 시트를 닫지 않아요 (응답 전에 닫으면 실패를 보여줄 수 없어요). 키는 `useAdjustStock`의 mutationKey prefix
  const isAdjusting = useIsMutating({ mutationKey: ["stock-adjust"] }) > 0;

  function changeFilter(next: InventoryFilter) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "lowStock") params.set("filter", "lowStock");
    else params.delete("filter");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-3 md:gap-4">
      <div className="flex items-center gap-3 pt-4">
        <h1 className="min-w-0 flex-1 text-title-1 text-text max-lg:text-title-3">{STOCK.title}</h1>
        <Button onClick={() => setSheet({ type: "create" })} className="shrink-0">
          <Plus className="size-5" aria-hidden="true" />
          {BTN.addItem}
        </Button>
      </div>
      <AsyncBoundary
        loading={<LoadingState className="min-h-80 justify-center" />}
        errorTitle={STOCK.loadError}
      >
        <InventoryList
          filter={filter}
          onFilterChange={changeFilter}
          onAddItem={() => setSheet({ type: "create" })}
          onEditItem={(itemId) => setSheet({ type: "edit", itemId })}
          onAdjustItem={(itemId) => setSheet({ type: "adjust", itemId })}
        />
      </AsyncBoundary>
      <GuardedSheet
        open={sheet?.type === "adjust"}
        title={QUICK.stock.title}
        onClose={close}
        busy={isAdjusting}
      >
        {({ setDirty, requestClose }) =>
          sheet?.type === "adjust" ? (
            <AdjustStockForm
              key={sheet.itemId}
              itemId={sheet.itemId}
              onDone={close}
              onCancel={requestClose}
              onDirtyChange={setDirty}
            />
          ) : null
        }
      </GuardedSheet>
      <GuardedSheet open={sheet?.type === "create"} title={STOCK.item.createTitle} onClose={close}>
        {({ setDirty, setBusy }) => (
          <ItemForm onDone={close} onDirtyChange={setDirty} onBusyChange={setBusy} />
        )}
      </GuardedSheet>
      <GuardedSheet open={sheet?.type === "edit"} title={STOCK.item.editTitle} onClose={close}>
        {({ setDirty, setBusy }) =>
          sheet?.type === "edit" ? (
            <EditItemBody
              itemId={sheet.itemId}
              onDone={close}
              onDirtyChange={setDirty}
              onBusyChange={setBusy}
            />
          ) : null
        }
      </GuardedSheet>
    </div>
  );
}

/** 편집 시트 본문: 목록 캐시에서 품목을 찾아요. 그 사이 삭제됐으면 아무것도 그리지 않아요 */
function EditItemBody({
  itemId,
  onDone,
  onDirtyChange,
  onBusyChange,
}: {
  itemId: string;
  onDone: () => void;
  onDirtyChange: (isDirty: boolean) => void;
  onBusyChange: (isBusy: boolean) => void;
}) {
  const { data } = useQuery(inventoryQueries.list());
  const item = data?.items.find((candidate) => candidate.id === itemId);
  if (!item) return null;
  return (
    <ItemForm
      key={item.id}
      item={item}
      onDone={onDone}
      onDirtyChange={onDirtyChange}
      onBusyChange={onBusyChange}
    />
  );
}
