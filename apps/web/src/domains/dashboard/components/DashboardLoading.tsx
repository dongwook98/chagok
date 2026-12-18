import { Card, LoadingState } from "@/shared/ui";

/** 첫 조회 중 자리. 영역마다 최소 높이를 고정해서 데이터가 들어와도 레이아웃이 튀지 않아요 (DASHBOARD 10) */
export function DashboardLoading() {
  return (
    <div className="grid grid-cols-1 gap-3 md:gap-4 lg:gap-6">
      <Card as="section" className="flex min-h-56 items-center justify-center">
        <LoadingState />
      </Card>
      <Card as="section" className="flex min-h-80 items-center justify-center">
        <LoadingState />
      </Card>
      <Card as="section" className="flex min-h-64 items-center justify-center">
        <LoadingState />
      </Card>
    </div>
  );
}
