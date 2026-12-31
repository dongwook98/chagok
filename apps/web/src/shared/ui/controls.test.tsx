import { QueryClient, QueryClientProvider, useSuspenseQuery } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "../api";
import { AsyncBoundary, Badge, EmptyState, ListItem, SegmentedControl, Switch } from ".";

const OPTIONS = [
  { value: 7, label: "7일" },
  { value: 30, label: "30일" },
] as const;

function Controlled({ onChange }: { onChange?: (value: 7 | 30) => void }) {
  const [value, setValue] = useState<7 | 30>(7);
  return (
    <SegmentedControl
      aria-label="추이 구간"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe("Switch", () => {
  function Toggle({ initial = false, disabled }: { initial?: boolean; disabled?: boolean }) {
    const [on, setOn] = useState(initial);
    return <Switch aria-label="알림" checked={on} onCheckedChange={setOn} disabled={disabled} />;
  }

  it("switch 역할과 aria-checked로 상태를 알려요", () => {
    render(<Toggle initial />);
    expect(screen.getByRole("switch", { name: "알림" })).toBeChecked();
  });

  it("누를 때마다 바뀌어요 (Space·Enter는 button 기본 동작이 같은 클릭을 보내요)", () => {
    render(<Toggle />);
    const toggle = screen.getByRole("switch", { name: "알림" });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
  });

  it("터치 영역은 높이 44px 이상(h-11)이에요", () => {
    render(<Toggle />);
    expect(screen.getByRole("switch")).toHaveClass("h-11");
  });

  it("disabled면 바뀌지 않아요", () => {
    render(<Toggle disabled />);
    const toggle = screen.getByRole("switch", { name: "알림" });
    expect(toggle).toBeDisabled();
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
  });
});

describe("SegmentedControl", () => {
  it("radiogroup과 radio 역할로 선택 상태를 알려요", () => {
    render(<Controlled />);
    expect(screen.getByRole("radiogroup", { name: "추이 구간" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "7일" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "30일" })).not.toBeChecked();
  });

  it("선택 항목만 탭 순서에 들어가요 (roving tabindex)", () => {
    render(<Controlled />);
    expect(screen.getByRole("radio", { name: "7일" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("radio", { name: "30일" })).toHaveAttribute("tabindex", "-1");
  });

  it("→ 키로 다음 항목을 선택하고 포커스를 옮겨요", () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const first = screen.getByRole("radio", { name: "7일" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith(30);
    expect(screen.getByRole("radio", { name: "30일" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "30일" })).toHaveFocus();
  });

  it("← 키는 끝에서 반대쪽 끝으로 돌아가요", () => {
    render(<Controlled />);
    const first = screen.getByRole("radio", { name: "7일" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "30일" })).toHaveFocus();
  });

  it("클릭하면 선택해요", () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "30일" }));
    expect(onChange).toHaveBeenCalledWith(30);
  });
});

describe("Badge", () => {
  it("문구를 보여주고 tone별 색 클래스를 가져요", () => {
    render(<Badge tone="warning">재고 부족</Badge>);
    const badge = screen.getByText("재고 부족");
    expect(badge.className).toContain("bg-warning-tint");
    expect(badge.className).toContain("text-warning");
  });
});

describe("ListItem", () => {
  it("href가 있으면 링크, onSelect가 있으면 버튼, 둘 다 없으면 정보 표시예요", () => {
    render(
      <ul>
        <ListItem icon={<span />} title="우유" href="/inventory?filter=lowStock" />
        <ListItem icon={<span />} title="원두" onSelect={() => undefined} />
        <ListItem icon={<span />} title="기록" description="보조" trailing="방금 전" />
      </ul>,
    );
    expect(screen.getByRole("link", { name: /우유/ })).toHaveAttribute(
      "href",
      "/inventory?filter=lowStock",
    );
    expect(screen.getByRole("button", { name: /원두/ })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("방금 전")).toBeInTheDocument();
  });
});

describe("EmptyState icon", () => {
  it("icon을 넘기면 기본 심볼 대신 보여줘요", () => {
    render(<EmptyState title="재고가 모두 충분해요" icon={<span data-testid="custom-icon" />} />);
    expect(screen.getByTestId("custom-icon")).toBeInTheDocument();
  });
});

describe("AsyncBoundary 오류 설명", () => {
  function Failing({ error }: { error: Error }) {
    useSuspenseQuery({
      queryKey: ["fail", error.message],
      queryFn: () => Promise.reject(error),
      retry: false,
    });
    return null;
  }
  function renderFailing(error: Error) {
    const client = new QueryClient();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <QueryClientProvider client={client}>
        <AsyncBoundary errorTitle="대시보드를 불러오지 못했어요">
          <Failing error={error} />
        </AsyncBoundary>
      </QueryClientProvider>,
    );
  }

  it("네트워크 오류는 연결 안내 문구를 보여줘요", async () => {
    renderFailing(new ApiError({ code: "NETWORK", message: "x", status: 0 }));
    expect(await screen.findByText(/연결이 불안정해요/)).toBeInTheDocument();
  });
  it("그 외 오류는 일반 안내 문구를 보여줘요", async () => {
    renderFailing(new ApiError({ code: "INTERNAL", message: "x", status: 500 }));
    expect(await screen.findByText(/문제가 생겼어요/)).toBeInTheDocument();
  });
});
