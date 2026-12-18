import { QueryClient, QueryClientProvider, useSuspenseQuery } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Amount, AsyncBoundary, Button, EmptyState, ErrorState, LoadingState } from ".";

describe("Button", () => {
  it("variant 글자 색과 size 글자 크기를 둘 다 가져요", () => {
    render(
      <Button variant="primary" size="md">
        저장
      </Button>,
    );
    const button = screen.getByRole("button", { name: "저장" });
    expect(button.className).toContain("text-primary-foreground");
    expect(button.className).toContain("text-body-strong");
  });

  it("라벨을 렌더링해요", () => {
    render(<Button>저장하기</Button>);
    expect(screen.getByRole("button", { name: "저장하기" })).toBeEnabled();
  });
  it("disabled면 비활성화돼요", () => {
    render(<Button disabled>저장하기</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
  });
  it("loading이면 aria-busy가 켜지고 비활성화돼요", () => {
    render(<Button loading>저장하기</Button>);
    const btn = screen.getByRole("button");
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(btn).toBeDisabled();
  });
});

describe("Amount", () => {
  it("금액 형식으로 보여줘요", () => {
    render(<Amount value={482000} />);
    expect(screen.getByText("482,000원")).toHaveClass("num");
  });
  it("signed면 부호를 붙여요", () => {
    render(<Amount value={52000} signed />);
    expect(screen.getByText("+52,000원")).toBeInTheDocument();
  });
});

describe("EmptyState / LoadingState", () => {
  it("EmptyState가 제목을 보여줘요", () => {
    render(<EmptyState title="아직 기록이 없어요" description="오늘 첫 매출을 입력해 보세요" />);
    expect(screen.getByText("아직 기록이 없어요")).toBeInTheDocument();
  });
  it("LoadingState는 status 역할과 라벨을 가져요", () => {
    render(<LoadingState />);
    expect(screen.getByRole("status")).toHaveTextContent("불러오고 있어요");
  });
});

describe("ErrorState", () => {
  it("role=alert로 제목·기본 설명·다시 시도 버튼을 보여줘요", async () => {
    const onRetry = vi.fn();
    render(<ErrorState title="매출을 불러오지 못했어요" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("매출을 불러오지 못했어요");
    expect(screen.getByText("잠시 뒤에 다시 시도해 주세요")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

function Value({ fn }: { fn: () => Promise<string> }) {
  const { data } = useSuspenseQuery({ queryKey: ["v"], queryFn: fn, retry: false });
  return <p>{data}</p>;
}

describe("AsyncBoundary", () => {
  it("로딩 → 성공이면 내용을 보여줘요", async () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AsyncBoundary>
          <Value fn={async () => "안녕"} />
        </AsyncBoundary>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(await screen.findByText("안녕")).toBeInTheDocument();
  });

  it("실패하면 ErrorState를 보여주고 다시 시도하면 쿼리를 다시 불러와요", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("x"))
      .mockResolvedValue("복구");
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AsyncBoundary errorTitle="불러오지 못했어요">
          <Value fn={fn} />
        </AsyncBoundary>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("불러오지 못했어요");
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText("복구")).toBeInTheDocument();
    expect(fn).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});
