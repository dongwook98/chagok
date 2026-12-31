"use client";

import { type Ref, useState } from "react";

import { applyKeypadWon, type KeypadAction, useMediaQuery, WIDE_QUERY } from "@/shared/lib";
import { MoneyField, NumberKeypad } from "@/shared/ui";

type KeypadMoneyFieldProps = {
  label: string;
  name?: string;
  error?: string;
  hint?: string;
  disabled?: boolean;
  hideLabel?: boolean;
  ref?: Ref<HTMLInputElement>;
} & (
  | { allowEmpty?: false; value: number; onChange: (value: number) => void }
  | { allowEmpty: true; value: number | null; onChange: (value: number | null) => void }
);

/**
 * 금액 입력칸 + 모바일 숫자 키패드 (설정 화면의 금액 입력이 같이 써요).
 * 좁은 화면(<768)에서는 입력칸에 포커스가 있는 동안만 키패드를 아래에 펼쳐요. 넓은 화면은 직접 타이핑해요.
 * `allowEmpty`는 `MoneyField`와 같아요: 켜면 마지막 숫자를 지웠을 때 0이 아니라 빈 칸(`null`)이 돼요.
 */
export function KeypadMoneyField(props: KeypadMoneyFieldProps) {
  const { label, name, error, hint, disabled, hideLabel, ref } = props;
  const isWide = useMediaQuery(WIDE_QUERY);
  const [keypadOpen, setKeypadOpen] = useState(false);

  function handleKeypad(action: KeypadAction) {
    if (props.allowEmpty) {
      const current = props.value ?? 0;
      const clearing = action.type === "clear" || (action.type === "backspace" && current < 10);
      props.onChange(clearing ? null : applyKeypadWon(current, action));
    } else {
      props.onChange(applyKeypadWon(props.value, action));
    }
  }

  const field = { label, name, error, hint, disabled, hideLabel, ref };
  return (
    <div
      className="flex flex-col gap-3"
      onFocus={() => setKeypadOpen(true)}
      onBlur={(event) => {
        // 포커스가 이 영역 밖으로 갔을 때(빈 곳을 눌러 `relatedTarget`이 null인 경우 포함) 닫아요.
        // 키패드 키는 아래 `onMouseDown`이 포커스를 뺏지 못하게 막아서 여기로 오지 않아요
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setKeypadOpen(false);
      }}
    >
      {props.allowEmpty ? (
        <MoneyField {...field} allowEmpty value={props.value} onChange={props.onChange} />
      ) : (
        <MoneyField {...field} value={props.value} onChange={props.onChange} />
      )}
      {!isWide && keypadOpen ? (
        // 키를 눌러도 입력창 포커스를 유지해요 (포커스가 빠지면 키패드가 닫혀요)
        <div onMouseDown={(event) => event.preventDefault()}>
          <NumberKeypad disabled={disabled} onInput={handleKeypad} />
        </div>
      ) : null}
    </div>
  );
}
