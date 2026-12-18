"use client";

import { useMediaQuery, WIDE_QUERY } from "../lib";
import type { BottomSheetProps } from "./BottomSheet";
import { ModalPanel } from "./ModalPanel";

export type SheetProps = BottomSheetProps;

/**
 * 폭에 따라 바텀시트(<768) / 다이얼로그(≥768) 모양으로 바뀌는 입력 컨테이너. 매출·지출·재고 폼은 이걸 써요.
 * 기준 768은 `MoneyField`의 키패드/직접 입력 분기와 같아요 (`WIDE_QUERY`).
 * 컴포넌트 종류를 바꾸지 않고 `variant`만 바꿔서, 창 크기가 바뀌어도 안의 폼 상태(입력값·포커스)가 유지돼요.
 */
export function Sheet(props: SheetProps) {
  const isWide = useMediaQuery(WIDE_QUERY);
  return <ModalPanel {...props} variant={isWide ? "dialog" : "sheet"} />;
}
