import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { applyKeypadWon } from "../lib";
import { MoneyField, NumberKeypad } from ".";

function stubWide(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
afterEach(() => vi.unstubAllGlobals());

describe("NumberKeypad", () => {
  it("숫자 키 10개, 00, 지우기가 있고 각 키에 aria-label이 있어요", () => {
    render(<NumberKeypad onInput={() => undefined} />);
    for (const label of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "0 두 개", "지우기"]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
    expect(screen.getAllByRole("button")).toHaveLength(12);
  });

  it("키 높이는 56px(h-14)이에요", () => {
    render(<NumberKeypad onInput={() => undefined} />);
    for (const key of screen.getAllByRole("button")) expect(key.className).toContain("h-14");
  });

  it("누른 키를 동작으로 알려줘요", () => {
    const onInput = vi.fn();
    render(<NumberKeypad onInput={onInput} />);
    fireEvent.click(screen.getByRole("button", { name: "7" }));
    fireEvent.click(screen.getByRole("button", { name: "0 두 개" }));
    fireEvent.click(screen.getByRole("button", { name: "지우기" }));
    expect(onInput.mock.calls).toEqual([
      [{ type: "digit", digit: "7" }],
      [{ type: "doubleZero" }],
      [{ type: "backspace" }],
    ]);
  });

  it("decimal 변형은 00 자리가 소수점이에요", () => {
    const onInput = vi.fn();
    render(<NumberKeypad variant="decimal" onInput={onInput} />);
    expect(screen.queryByRole("button", { name: "0 두 개" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "소수점" }));
    expect(onInput).toHaveBeenCalledWith({ type: "dot" });
  });

  it("키패드에 포커스가 있을 때 물리 키보드 숫자·Backspace가 같은 동작이에요", () => {
    const onInput = vi.fn();
    render(<NumberKeypad onInput={onInput} />);
    const key = screen.getByRole("button", { name: "5" });
    fireEvent.keyDown(key, { key: "3" });
    fireEvent.keyDown(key, { key: "Backspace" });
    fireEvent.keyDown(key, { key: "a" });
    expect(onInput.mock.calls).toEqual([[{ type: "digit", digit: "3" }], [{ type: "backspace" }]]);
  });

  it("disabled면 입력하지 않아요", () => {
    const onInput = vi.fn();
    render(<NumberKeypad disabled onInput={onInput} />);
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    expect(onInput).not.toHaveBeenCalled();
  });
});

function Controlled({ initial = 0 }: { initial?: number }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <MoneyField
        label="금액"
        value={value}
        onChange={setValue}
        error={value > 5 ? "오류" : undefined}
      />
      <NumberKeypad onInput={(action) => setValue(applyKeypadWon(value, action))} />
    </>
  );
}

describe("MoneyField (데스크탑 ≥768)", () => {
  it("직접 입력할 수 있고 쉼표로 끊어 보여줘요", () => {
    stubWide(true);
    render(<Controlled />);
    const input = screen.getByRole("textbox", { name: "금액" });
    expect(input).not.toHaveAttribute("readonly");
    expect(input).toHaveAttribute("inputmode", "numeric");
    fireEvent.change(input, { target: { value: "1234000" } });
    expect(input).toHaveValue("1,234,000");
    fireEvent.change(input, { target: { value: "12,34,5" } });
    expect(input).toHaveValue("12,345");
    fireEvent.change(input, { target: { value: "12,345abc" } }); // 숫자가 아닌 문자는 무시
    expect(input).toHaveValue("12,345");
    fireEvent.change(input, { target: { value: "12500.5" } }); // 소수점이 섞인 붙여넣기는 무시
    expect(input).toHaveValue("12,345");
    fireEvent.change(input, { target: { value: "99999999999" } }); // 11자리는 무시
    expect(input).toHaveValue("12,345");
    fireEvent.change(input, { target: { value: "9999999999" } }); // 10자리 최대
    expect(input).toHaveValue("9,999,999,999");
  });

  it("10자리를 넘는 입력은 조용히 무시해요", () => {
    stubWide(true);
    render(<Controlled initial={9_999_999_999} />);
    const input = screen.getByRole("textbox", { name: "금액" });
    fireEvent.change(input, { target: { value: "99999999999" } });
    expect(input).toHaveValue("9,999,999,999");
  });

  it("오류 문구를 aria-describedby로 연결하고 aria-invalid를 달아요", () => {
    stubWide(true);
    render(<Controlled initial={10} />);
    const input = screen.getByRole("textbox", { name: "금액" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    const describedBy = input.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)).toHaveTextContent("오류");
  });
});

describe("MoneyField 커서", () => {
  it("쉼표를 다시 끼워도 커서는 같은 숫자 뒤에 남아요", () => {
    stubWide(true);
    render(<Controlled />);
    const input = screen.getByRole("textbox", { name: "금액" });
    if (!(input instanceof HTMLInputElement)) throw new Error("input이 아니에요");
    fireEvent.change(input, { target: { value: "1234" } });
    expect(input).toHaveValue("1,234");
    input.focus();
    // "1,234"의 맨 앞에 9를 끼워 "91,234"로 입력 → 커서는 9 바로 뒤(1)에 있어야 해요
    input.value = "91,234";
    input.setSelectionRange(1, 1);
    fireEvent.change(input, { target: { value: "91,234" } });
    expect(input).toHaveValue("91,234");
    expect(input.selectionStart).toBe(1);
    // "91,234"의 가운데에 5를 끼워 "915,234"로 입력 → 재포맷으로 "915,234" (숫자 3개 뒤 = 인덱스 3)
    input.value = "915,234";
    input.setSelectionRange(3, 3);
    fireEvent.change(input, { target: { value: "915,234" } });
    expect(input.selectionStart).toBe(3);
  });
});

describe("MoneyField (모바일 <768)", () => {
  it("OS 키보드를 막고(readOnly, inputMode none) 키패드로 입력해요", () => {
    stubWide(false);
    render(<Controlled />);
    const input = screen.getByRole("textbox", { name: "금액" });
    expect(input).toHaveAttribute("readonly");
    expect(input).toHaveAttribute("inputmode", "none");
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "0 두 개" }));
    fireEvent.click(screen.getByRole("button", { name: "0 두 개" }));
    expect(input).toHaveValue("10,000");
    fireEvent.click(screen.getByRole("button", { name: "지우기" }));
    expect(input).toHaveValue("1,000");
  });

  it("readOnly여도 포커스되고 물리 키보드 숫자·Backspace가 키패드와 똑같이 동작해요", () => {
    stubWide(false);
    render(<Controlled />);
    const input = screen.getByRole("textbox", { name: "금액" });
    input.focus();
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: "4" });
    fireEvent.keyDown(input, { key: "2" });
    expect(input).toHaveValue("42");
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(input).toHaveValue("4");
  });
});

describe("MoneyField allowEmpty · typing (마감의 실제 현금)", () => {
  function EmptyableField() {
    const [value, setValue] = useState<number | null>(null);
    return (
      <>
        <MoneyField
          allowEmpty
          typing
          required
          label="실제 현금"
          value={value}
          onChange={setValue}
        />
        <output>{value === null ? "빈 칸" : String(value)}</output>
      </>
    );
  }

  it("모바일에서도 OS 숫자 키보드로 직접 입력하고, 비우면 null이에요", () => {
    stubWide(false);
    render(<EmptyableField />);
    const input = screen.getByLabelText("실제 현금");
    expect(input).toHaveAttribute("inputMode", "numeric");
    expect(input).not.toHaveAttribute("readonly");
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toHaveValue("");
    fireEvent.change(input, { target: { value: "130000" } });
    expect(input).toHaveValue("130,000");
    fireEvent.change(input, { target: { value: "" } });
    expect(screen.getByText("빈 칸")).toBeInTheDocument();
  });
});
