"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Controller, get, useForm, useWatch } from "react-hook-form";

import {
  type CreateSalesEntryInput,
  CreateSalesEntryInputSchema,
  IsoDateSchema,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@chagok/contracts";

import { closingQueries, isDayClosedError } from "@/domains/closing";
import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN, VAL } from "@/shared/config";
import { applyKeypadWon, useBusinessDate, useMediaQuery, WIDE_QUERY } from "@/shared/lib";
import { Button, NumberKeypad } from "@/shared/ui";

import { DayClosedNotice } from "./DayClosedNotice";
import { SaleAmountRow } from "./SaleAmountRow";
import { SaleDateField } from "./SaleDateField";
import { SaleMemoField } from "./SaleMemoField";
import { SaleTotal } from "./SaleTotal";

export type SaleFormValues = {
  businessDate: string;
  card: number;
  cash: number;
  transfer: number;
  delivery: number;
  memo: string;
};

type SaleFormProps = {
  defaultValues: SaleFormValues;
  /** 검증을 통과한 값으로 저장해요. 실패하면 reject — 폼이 오류를 보여주고 값을 그대로 둬요 (INPUT-UX 3) */
  onSave: (values: CreateSalesEntryInput) => Promise<unknown>;
  onCancel?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  /** 원래 날짜가 마감돼서 볼 수만 있을 때 (수정 시트). 모든 필드 `readOnly`, 저장·추가 동작 비활성 */
  locked?: boolean;
  /** 날짜 아래 한 줄 (매출 입력의 "오늘 지금까지 …") */
  renderDaySummary?: (date: string) => ReactNode;
  /** 폼 맨 위 (수정 시트의 "마감했어요" 배지) */
  header?: ReactNode;
  /** 저장 버튼 옆 동작 (수정 시트의 "삭제") */
  extraActions?: ReactNode;
};

const FIELD_NAMES = ["businessDate", ...PAYMENT_METHODS, "memo"] as const;
type FieldName = (typeof FIELD_NAMES)[number];

/** 서버 `VALIDATION_ERROR.details[].path[0]`이 폼 필드인지 (INPUT-UX 3) */
function isFieldName(name: unknown): name is FieldName {
  return FIELD_NAMES.some((field) => field === name);
}

/**
 * 매출 입력·수정이 같이 쓰는 폼 본체 (QUICK-ENTRY 2단계-A, SALES 5 수정 폼).
 * 레이아웃: 루트 `flex min-h-0 flex-1 flex-col`, 스크롤 영역 `flex-1 overflow-y-auto px-5`,
 * 키패드·저장은 `shrink-0 px-5 pb-5`로 하단 고정 (QUICK-ENTRY 슬롯 계약).
 */
export function SaleForm({
  defaultValues,
  onSave,
  onCancel,
  onDirtyChange,
  locked = false,
  renderDaySummary,
  header,
  extraActions,
}: SaleFormProps) {
  const today = useBusinessDate();
  const isWide = useMediaQuery(WIDE_QUERY);
  const totalErrorId = useId();
  const closedNoticeId = useId();
  const form = useForm({
    resolver: zodResolver(CreateSalesEntryInputSchema),
    defaultValues,
  });
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isDirty, isSubmitting, isSubmitted },
  } = form;
  const [active, setActive] = useState<PaymentMethod>("card");
  const [memoFocused, setMemoFocused] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const amountRefs = useRef<Partial<Record<PaymentMethod, HTMLInputElement | null>>>({});

  const values = useWatch({ control });
  const date = values.businessDate ?? "";
  const validDate = IsoDateSchema.safeParse(date).success;
  const closing = useQuery({ ...closingQueries.status(date), enabled: validDate });
  // 서버 DAY_CLOSED는 마감 조회를 다시 받는 동안만 믿어요. 받은 뒤에는 조회 결과(다시 열었으면 open)를 따라요
  const dayClosed =
    closing.data?.status === "closed" || (isDayClosedError(submitError) && closing.isFetching);
  const readOnly = locked;
  const saveDisabled = locked || dayClosed;
  // 입력 중 미리보기 합계 (저장 값 아님, DOMAIN 3)
  const previewTotal = PAYMENT_METHODS.reduce((sum, method) => sum + (values[method] ?? 0), 0);
  const totalError = totalMessage(errors);
  const formError =
    submitError && !isDayClosedError(submitError) ? getErrorMessage(submitError) : null;

  // 쉘에 "입력값이 있나"를 알려요 (닫기 확인). 부모 상태와 동기화라서 effect예요
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // 시트가 열리면 카드 행에 포커스 (QUICK-ENTRY 6). 시트가 첫 입력(날짜)에 포커스를 준 다음에 옮겨요
  useEffect(() => {
    if (locked) return;
    const frame = requestAnimationFrame(() => amountRefs.current.card?.focus());
    return () => cancelAnimationFrame(frame);
  }, [locked]);

  const submit = (event: FormEvent<HTMLFormElement>) =>
    handleSubmit(
      async (input) => {
        if (input.businessDate > today) {
          setError("businessDate", { message: VAL.date.future }, { shouldFocus: true });
          return;
        }
        setSubmitError(null);
        try {
          await onSave(input);
        } catch (error) {
          const details =
            error instanceof ApiError && error.code === "VALIDATION_ERROR"
              ? (error.details ?? [])
              : [];
          let unmapped = details.length === 0;
          for (const detail of details) {
            const name = detail.path[0];
            if (isFieldName(name)) setError(name, { message: detail.message });
            else if (name === "total") setError("root.total", { message: detail.message });
            else unmapped = true;
          }
          if (unmapped) setSubmitError(error);
        }
      },
      (invalid) => {
        if (get(invalid, "total")) amountRefs.current.card?.focus();
      },
    )(event);

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pt-1 pb-3">
        {header}
        <div>
          <Controller
            control={control}
            name="businessDate"
            render={({ field, fieldState }) => (
              <SaleDateField
                ref={field.ref}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  setSubmitError(null);
                }}
                onBlur={field.onBlur}
                today={today}
                error={fieldState.error?.message}
                readOnly={readOnly}
              />
            )}
          />
          {renderDaySummary && validDate ? renderDaySummary(date) : null}
        </div>
        {dayClosed && !locked ? (
          <DayClosedNotice
            id={closedNoticeId}
            onNavigate={(event) => {
              // 입력값이 있으면 이동하지 않고 닫기 확인부터 물어요 (확인 없이 값을 잃지 않게)
              if (isDirty) event.preventDefault();
              onCancel?.();
            }}
          />
        ) : null}
        {formError ? (
          <p role="alert" className="rounded-control bg-danger-tint px-4 py-3 text-label text-text">
            {formError}
          </p>
        ) : null}
        <SaleTotal previewTotal={previewTotal} error={totalError} errorId={totalErrorId} />
        <div className="flex flex-col gap-1">
          {PAYMENT_METHODS.map((method) => (
            <Controller
              key={method}
              control={control}
              name={method}
              render={({ field, fieldState }) => (
                <SaleAmountRow
                  ref={(node) => {
                    field.ref(node);
                    amountRefs.current[method] = node;
                  }}
                  label={PAYMENT_METHOD_LABELS[method]}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  active={!isWide && !readOnly && active === method}
                  onActivate={() => setActive(method)}
                  error={fieldState.error?.message}
                  readOnly={readOnly}
                />
              )}
            />
          ))}
        </div>
        <Controller
          control={control}
          name="memo"
          render={({ field, fieldState }) => (
            <SaleMemoField
              ref={field.ref}
              name={field.name}
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={() => {
                field.onBlur();
                setMemoFocused(false);
              }}
              onFocus={() => setMemoFocused(true)}
              maxLength={200}
              error={fieldState.error?.message}
              readOnly={readOnly}
              defaultOpen={defaultValues.memo !== ""}
            />
          )}
        />
      </div>
      <div className="flex shrink-0 flex-col gap-3 px-5 pt-2 pb-5">
        {!isWide && !memoFocused && !readOnly ? (
          <NumberKeypad
            disabled={dayClosed}
            onInput={(action) =>
              setValue(active, applyKeypadWon(getValues(active), action), {
                shouldDirty: true,
                shouldValidate: isSubmitted,
              })
            }
          />
        ) : null}
        <div className="flex gap-2">
          <Button
            type="submit"
            size="lg"
            className="flex-1"
            loading={isSubmitting}
            disabled={saveDisabled}
            aria-describedby={dayClosed && !locked ? closedNoticeId : undefined}
          >
            {BTN.save}
          </Button>
          {extraActions}
          {isWide && onCancel ? (
            <Button variant="secondary" size="lg" onClick={onCancel} disabled={isSubmitting}>
              {BTN.cancel}
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  );
}

/** 합계 오류 (`VAL.sale.anyPositive`). 스키마가 `path: ["total"]`로 내려서 폼 필드 타입에는 없는 자리예요 */
function totalMessage(errors: unknown): string | undefined {
  const value: unknown = get(errors, "total") ?? get(errors, "root.total");
  if (typeof value !== "object" || value === null || !("message" in value)) return undefined;
  return typeof value.message === "string" ? value.message : undefined;
}
