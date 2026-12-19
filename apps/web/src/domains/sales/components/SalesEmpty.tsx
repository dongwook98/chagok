"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { EMPTY } from "@/shared/config";
import { useBusinessDate } from "@/shared/lib";
import { EmptyState } from "@/shared/ui";

import { salesQueries } from "../api/sales.queries";
import { lastMonthRange } from "../model/period";

type SalesEmptyProps = {
  /** 이번 달을 보고 있을 때만 첫 사용일 수 있어요 */
  firstUse: boolean;
  addAction?: ReactNode;
};

/**
 * 기간에 매출이 없을 때 (SALES 4). 이번 달이 비었어도 지난 달 기록이 있으면 첫 사용이 아니라서
 * "이 기간에는 매출이 없어요"를 보여줘요. 지난 달을 확인하는 동안에도 같은 문구예요 (첫 사용이라고 잘못 말하지 않게).
 */
export function SalesEmpty({ firstUse, addAction }: SalesEmptyProps) {
  const today = useBusinessDate();
  const previous = useQuery({ ...salesQueries.list(lastMonthRange(today)), enabled: firstUse });
  const isFirstUse = firstUse && previous.data?.items.length === 0;
  const empty = isFirstUse ? EMPTY.sales : EMPTY.salesFiltered;
  return (
    <EmptyState
      title={empty.title}
      description={empty.description}
      action={isFirstUse ? addAction : undefined}
    />
  );
}
