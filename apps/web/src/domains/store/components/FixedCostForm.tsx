"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";

import {
  type CreateFixedCostInput,
  CreateFixedCostInputSchema,
  type FixedCost,
  type UpdateFixedCostInput,
  UpdateFixedCostInputSchema,
} from "@chagok/contracts";

import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN, SETTINGS } from "@/shared/config";
import { Button, TextField } from "@/shared/ui";

import { KeypadMoneyField } from "./KeypadMoneyField";

type Field = "name" | "amount";
type FieldErrors = Partial<Record<Field, string>>;

const isField = (value: unknown): value is Field => value === "name" || value === "amount";

type OnError = (error: unknown) => void;

/**
 * 검증을 통과한 값을 `onSave`로 넘겨요. 성공하면 부른 쪽이 폼을 닫고, 실패하면 `onError`로 알려줘서
 * 입력한 값은 그대로 두고 오류만 보여줘요
 */
type FixedCostFormProps = {
  /** 요청 중이면 입력과 버튼이 잠겨요 */
  pending: boolean;
  onCancel: () => void;
} & (
  | {
      /** 수정: 바꾼 필드만 보내요 */
      cost: FixedCost;
      onSave: (input: UpdateFixedCostInput, onError: OnError) => void;
    }
  | {
      /** 추가 */
      cost?: undefined;
      onSave: (input: CreateFixedCostInput, onError: OnError) => void;
    }
);

/** `details`의 첫 사유를 필드별로 모아요 */
function detailErrors(error: unknown): FieldErrors {
  const next: FieldErrors = {};
  for (const detail of error instanceof ApiError ? (error.details ?? []) : []) {
    const field = detail.path[0];
    if (isField(field) && !next[field]) next[field] = detail.message;
  }
  return next;
}

/**
 * 고정비 추가·수정에 같이 쓰는 인라인 폼 (SETTINGS 5). 열리면 이름 입력으로 포커스, Esc 취소.
 * 수정은 바꾼 필드만 검증·전송하고, 바뀐 게 없으면 요청 없이 닫아요.
 */
export function FixedCostForm(props: FixedCostFormProps) {
  const { pending, onCancel } = props;
  const [name, setName] = useState(props.cost?.name ?? "");
  const [amount, setAmount] = useState<number | null>(props.cost?.amount ?? null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // 응답을 기다리는 동안 들어오는 두 번째 제출을 막아요 (`pending`은 다음 렌더에야 켜져요)
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const failed = useRef(false);
  useEffect(() => {
    nameRef.current?.focus();
    nameRef.current?.select();
  }, []);

  // 저장 중에는 입력이 잠겨서 포커스가 빠져요. 실패하고 다시 풀리면 오류 필드(없으면 저장 버튼)로 돌려요
  useEffect(() => {
    if (pending || !failed.current) return;
    failed.current = false;
    (
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? saveRef.current
    )?.focus();
  }, [pending, errors, formError]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || submitting.current) return;

    if (props.cost) {
      const { cost, onSave } = props;
      const changed = {
        ...(name.trim() === cost.name ? {} : { name }),
        ...(amount === cost.amount ? {} : { amount }),
      };
      if (Object.keys(changed).length === 0) {
        onCancel();
        return;
      }
      const parsed = UpdateFixedCostInputSchema.safeParse(changed);
      if (!parsed.success) {
        showInvalid(parsed.error.issues);
        return;
      }
      send((onError) => onSave(parsed.data, onError));
    } else {
      const { onSave } = props;
      const parsed = CreateFixedCostInputSchema.safeParse({ name, amount });
      if (!parsed.success) {
        showInvalid(parsed.error.issues);
        return;
      }
      send((onError) => onSave(parsed.data, onError));
    }
  }

  function showInvalid(issues: { path: PropertyKey[]; message: string }[]) {
    setErrors(firstIssues(issues));
    setFormError(null);
  }

  function send(save: (onError: OnError) => void) {
    setErrors({});
    setFormError(null);
    submitting.current = true;
    save((error) => {
      submitting.current = false;
      failed.current = true;
      const fieldErrors = detailErrors(error);
      if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors);
      else setFormError(getErrorMessage(error));
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Escape" || pending) return;
    event.preventDefault();
    event.stopPropagation();
    onCancel();
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      className="flex flex-col gap-4 rounded-control border border-border p-4"
    >
      <TextField
        ref={nameRef}
        label={SETTINGS.label.fixedCostName}
        name="name"
        placeholder={SETTINGS.fixedCost.namePlaceholder}
        value={name}
        onChange={(value) => {
          setName(value);
          setErrors((current) => ({ ...current, name: undefined }));
          setFormError(null);
        }}
        error={errors.name}
        disabled={pending}
        autoComplete="off"
      />
      <KeypadMoneyField
        allowEmpty
        label={SETTINGS.label.fixedCostAmount}
        name="amount"
        value={amount}
        onChange={(value) => {
          setAmount(value);
          setErrors((current) => ({ ...current, amount: undefined }));
          setFormError(null);
        }}
        error={errors.amount}
        disabled={pending}
      />
      {formError ? (
        <p role="alert" className="rounded-control bg-danger-tint p-3 text-label text-text">
          {formError}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="lg"
          className="flex-1"
          disabled={pending}
          onClick={onCancel}
        >
          {BTN.cancel}
        </Button>
        <Button ref={saveRef} type="submit" size="lg" className="flex-1" loading={pending}>
          {BTN.save}
        </Button>
      </div>
    </form>
  );
}

function firstIssues(issues: { path: PropertyKey[]; message: string }[]): FieldErrors {
  const next: FieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0];
    if (isField(field) && !next[field]) next[field] = issue.message;
  }
  return next;
}
