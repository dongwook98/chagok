import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Amount, Button, EmptyState, LoadingState } from ".";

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
