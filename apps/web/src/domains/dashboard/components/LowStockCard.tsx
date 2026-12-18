import { Check, ChevronRight, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { INVENTORY_UNIT_LABELS } from "@chagok/contracts";

import { BTN, EMPTY, LABEL } from "@/shared/config";
import { formatQuantity } from "@/shared/lib";
import { Badge, Card, EmptyState, ListItem } from "@/shared/ui";

import { useDashboard } from "../hooks/use-dashboard";
import { LOW_STOCK_LIMIT, type LowStockItem, sortLowStock } from "../model/low-stock";

const LOW_STOCK_HREF = "/inventory?filter=lowStock";

function describe(item: LowStockItem): string {
  const unit = INVENTORY_UNIT_LABELS[item.unit];
  return `${LABEL.lowStockRemaining(formatQuantity(item.quantity, unit))} · ${LABEL.lowStockMin(formatQuantity(item.minQuantity, unit))}`;
}

/** L1 재고 부족: 부족 비율이 낮은 순 5개. 행을 누르면 재고 화면(부족 필터)으로 가요 */
export function LowStockCard({ className }: { className?: string }) {
  const { data } = useDashboard((d) => d.lowStock);
  const items = sortLowStock(data);

  return (
    <Card as="section" className={className}>
      <div className="flex items-center gap-2">
        <h2 className="text-title-3 text-text">{LABEL.lowStock}</h2>
        {items.length > 0 ? <Badge tone="warning">{items.length}개</Badge> : null}
      </div>
      {items.length === 0 ? (
        <EmptyState
          title={EMPTY.dashboardLowStock.title}
          description={EMPTY.dashboardLowStock.description}
          className="py-6"
          icon={
            <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary">
              <Check className="size-6" aria-hidden="true" />
            </span>
          }
        />
      ) : (
        <>
          <ul className="mt-2">
            {items.slice(0, LOW_STOCK_LIMIT).map((item) => (
              <ListItem
                key={item.id}
                icon={<TriangleAlert className="size-5" aria-hidden="true" />}
                iconTone="warning"
                title={item.name}
                description={describe(item)}
                trailing={<Badge tone="warning">{LABEL.lowStock}</Badge>}
                href={LOW_STOCK_HREF}
              />
            ))}
          </ul>
          {items.length > LOW_STOCK_LIMIT ? (
            <Link
              href={LOW_STOCK_HREF}
              className="mt-2 flex min-h-11 items-center justify-center gap-0.5 rounded-control text-label text-primary hover:bg-surface-sunken"
            >
              {BTN.viewAll}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </>
      )}
    </Card>
  );
}
