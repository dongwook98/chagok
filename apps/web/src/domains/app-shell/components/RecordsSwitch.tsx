"use client";

import { usePathname, useRouter } from "next/navigation";
import { startTransition, useOptimistic } from "react";

import { NAV, ROUTES } from "@/shared/config";
import { SegmentedControl, type SegmentedOption } from "@/shared/ui";

type RecordsRoute = typeof ROUTES.sales | typeof ROUTES.expenses;

const OPTIONS: readonly SegmentedOption<RecordsRoute>[] = [
  { value: ROUTES.sales, label: NAV.sales },
  { value: ROUTES.expenses, label: NAV.expenses },
];

/**
 * 모바일·태블릿(<1024) "기록" 탭의 매출|지출 전환. 두 화면에서만 보여요 (데스크탑은 사이드바에 메뉴가 따로 있어요).
 * 화면이 아니라 `AppShell`이 그려서, 화살표로 옮겨 화면이 바뀌어도 포커스가 그대로 남아요.
 */
export function RecordsSwitch() {
  const pathname = usePathname();
  const current = OPTIONS.find((option) => option.value === pathname)?.value;
  return current ? <RecordsSwitchControl current={current} /> : null;
}

function RecordsSwitchControl({ current }: { current: RecordsRoute }) {
  const router = useRouter();
  // 다음 화면을 서버에서 받는 동안에도 누른 쪽이 바로 선택돼 보여요
  const [selected, setSelected] = useOptimistic(current);

  function handleChange(next: RecordsRoute) {
    if (next === selected) return;
    startTransition(() => {
      setSelected(next);
      router.push(next);
    });
  }

  return (
    <SegmentedControl
      aria-label={NAV.recordsSwitch}
      options={OPTIONS}
      value={selected}
      onChange={handleChange}
      className="mb-4 flex lg:hidden [&>button]:flex-1"
    />
  );
}
