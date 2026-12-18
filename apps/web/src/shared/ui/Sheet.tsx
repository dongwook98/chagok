"use client";

import { useMediaQuery, WIDE_QUERY } from "../lib";
import { BottomSheet, type BottomSheetProps } from "./BottomSheet";
import { Dialog } from "./Dialog";

export type SheetProps = BottomSheetProps;

/**
 * 폭에 따라 `BottomSheet`(<768) / `Dialog`(≥768)로 바뀌는 입력 컨테이너. 매출·지출·재고 폼은 이걸 써요.
 * 기준 768은 `MoneyField`의 키패드/직접 입력 분기와 같아요 (`WIDE_QUERY`).
 */
export function Sheet(props: SheetProps) {
  const isWide = useMediaQuery(WIDE_QUERY);
  return isWide ? <Dialog {...props} /> : <BottomSheet {...props} />;
}
