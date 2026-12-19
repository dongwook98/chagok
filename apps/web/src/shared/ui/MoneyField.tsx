"use client";

import { type KeyboardEvent, type Ref, useId, useLayoutEffect, useRef } from "react";

import {
  applyKeypadWon,
  cn,
  formatWonDigits,
  keypadActionFromKey,
  MAX_WON_DIGITS,
  useMediaQuery,
  WIDE_QUERY,
} from "../lib";

type MoneyValueProps =
  | {
      allowEmpty?: false;
      /** 정수 원. 폼 상태에는 숫자만 넣어요 (DOMAIN 3) */
      value: number;
      onChange: (value: number) => void;
    }
  | {
      /** 아직 입력하지 않은 상태(`null`, 빈 칸)를 둘 수 있어요. 필수 금액(마감의 실제 현금)에 써요 */
      allowEmpty: true;
      value: number | null;
      onChange: (value: number | null) => void;
    };

type MoneyFieldProps = MoneyValueProps & {
  label: string;
  onBlur?: () => void;
  name?: string;
  /** 필드 아래 오류 문구 (`VAL.*`). 있으면 `aria-invalid` + `aria-describedby`로 연결돼요 */
  error?: string;
  /** 오류 아래 보조 설명 */
  hint?: string;
  disabled?: boolean;
  /** 마감한 날처럼 값을 볼 수만 있을 때 */
  readOnly?: boolean;
  /** 라벨을 화면에서 숨기고 스크린 리더에만 읽혀요 (행 안에서 이미 이름이 보일 때) */
  hideLabel?: boolean;
  /** `display`는 모바일 시트에서 키패드 입력의 큰 금액 표시 (`text-display-sm`) */
  size?: "field" | "display";
  /**
   * true면 화면 폭과 상관없이 직접 타이핑해요 (모바일은 OS 숫자 키보드, `inputMode="numeric"`).
   * `NumberKeypad`를 쓰지 않는 화면(마감)용이에요
   */
  typing?: boolean;
  /** 필수 입력이면 `aria-required` */
  required?: boolean;
  ref?: Ref<HTMLInputElement>;
};

/**
 * 금액 입력 (정수 원, ≤ 9,999,999,999). 입력하는 동안 쉼표로 끊어 보여줘요 (`1,234,000`).
 * 입력 방식은 한 컴포넌트가 정해요 (INPUT-UX 1, 기준 `WIDE_QUERY` = 768):
 * - ≥768: 직접 타이핑 (`inputMode="numeric"`). 숫자·쉼표·공백만 받아요. 소수점·다른 문자가 섞인 붙여넣기와 자릿수를 넘치는 입력은 통째로 무시해요 (`12500.5`가 `125005`가 되지 않게).
 *   쉼표를 다시 끼우며 값이 바뀌어도 커서는 같은 숫자 뒤에 남아요
 * - <768: OS 키보드를 막고(`readOnly` + `inputMode="none"`) `NumberKeypad`로 입력해요.
 *   `readOnly`여도 포커스·`aria-label`은 유지하고, 물리 키보드의 숫자·Backspace는 키패드와 똑같이 동작해요.
 */
export function MoneyField(props: MoneyFieldProps) {
  const {
    label,
    value,
    onBlur,
    name,
    error,
    hint,
    disabled,
    readOnly,
    hideLabel,
    size = "field",
    typing = false,
    required,
    ref,
  } = props;
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const isWide = useMediaQuery(WIDE_QUERY);
  const keypadMode = !isWide && !typing;
  /** `allowEmpty`일 때만 빈 칸(`null`)을 넘기고, 아니면 0으로 넘겨요 */
  const emit = (next: number | null) => {
    if (props.allowEmpty) props.onChange(next);
    else props.onChange(next ?? 0);
  };
  const localRef = useRef<HTMLInputElement | null>(null);
  // 쉼표를 다시 끼운 뒤 커서를 "커서 앞 숫자 개수"가 같은 자리로 되돌려요 (DOM 동기화라서 effect가 맞아요)
  const caretDigits = useRef<number | null>(null);
  useLayoutEffect(() => {
    const input = localRef.current;
    const digitsBefore = caretDigits.current;
    caretDigits.current = null;
    if (!input || digitsBefore === null || document.activeElement !== input) return;
    let seen = 0;
    let position = input.value.length;
    if (digitsBefore === 0) position = 0;
    else {
      for (let i = 0; i < input.value.length; i += 1) {
        if (/\d/.test(input.value.charAt(i))) seen += 1;
        if (seen === digitsBefore) {
          position = i + 1;
          break;
        }
      }
    }
    input.setSelectionRange(position, position);
  });
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!keypadMode || readOnly || disabled) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const action = keypadActionFromKey(event.key, "money");
    if (!action) return;
    event.preventDefault();
    // allowEmpty: 마지막 숫자를 지우면 0이 아니라 빈 칸(아직 입력 안 함)으로 돌아가요
    if (
      props.allowEmpty &&
      (action.type === "clear" || (action.type === "backspace" && (value ?? 0) < 10))
    )
      emit(null);
    else emit(applyKeypadWon(value ?? 0, action));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={cn("text-label text-text-sub", hideLabel && "sr-only")}>
        {label}
      </label>
      <div
        className={cn(
          "flex items-center gap-1 rounded-control bg-surface-sunken px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
          size === "display" ? "h-16" : "h-14",
          error && "outline-2 outline-offset-0 outline-danger",
        )}
      >
        <input
          ref={(node) => {
            localRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
          }}
          id={id}
          name={name}
          type="text"
          inputMode={keypadMode ? "none" : "numeric"}
          autoComplete="off"
          readOnly={keypadMode || readOnly}
          disabled={disabled}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          value={value === null ? "" : formatWonDigits(String(value))}
          onChange={(event) => {
            if (keypadMode) return;
            const raw = event.target.value;
            // 숫자·쉼표·공백 말고는 (소수점 포함) 통째로 무시해요
            if (!/^[\d,\s]*$/.test(raw)) return;
            const digits = raw.replace(/\D/g, "");
            if (digits.length > MAX_WON_DIGITS) return;
            const caret = event.target.selectionStart ?? raw.length;
            caretDigits.current = raw.slice(0, caret).replace(/\D/g, "").length;
            emit(digits ? Number(digits) : props.allowEmpty ? null : 0);
          }}
          onBlur={onBlur}
          onFocus={(event) => event.target.select()}
          onKeyDown={handleKeyDown}
          className={cn(
            "num min-w-0 flex-1 bg-transparent text-right text-text outline-none read-only:cursor-default disabled:text-text-disabled",
            size === "display" ? "text-display-sm" : "text-title-3",
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            "shrink-0 text-text-sub",
            size === "display" ? "text-title-2" : "text-body",
          )}
        >
          원
        </span>
      </div>
      {error ? (
        <p id={errorId} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-caption text-text-sub">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
