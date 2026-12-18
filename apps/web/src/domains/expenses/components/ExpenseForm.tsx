"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useId, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { IsoDateSchema } from "@chagok/contracts";

import { closingQueries, isDayClosedError } from "@/domains/closing";
import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN } from "@/shared/config";
import { applyKeypadWon, useBusinessDate, useMediaQuery, WIDE_QUERY } from "@/shared/lib";
import { Button, ErrorState, LoadingState, MoneyField, NumberKeypad } from "@/shared/ui";

import { expenseCategoryQueries } from "../api/expenses.queries";
import {
  expenseFormResolver,
  type ExpenseFormValues,
  isExpenseFormField,
  resolveDefaultCategoryId,
} from "../model/expense-form";
import { type CategoryChipOption, CategoryChips } from "./CategoryChips";
import { DateField } from "./DateField";
import { DayClosedNotice } from "./DayClosedNotice";

export const EXPENSE_FORM_TEXT = {
  date: "날짜",
  category: "카테고리",
  amount: "금액",
  memo: "메모(선택)",
  addMemo: "메모 추가",
  memoPlaceholder: "예) 원두",
  archivedCategory: "삭제한 카테고리",
} as const;

const MEMO_MAX = 200;

type ExpenseFormProps = {
  defaultValues: ExpenseFormValues;
  /** `categoryId`가 비었을 때 보여줄 카테고리 (마지막 사용 카테고리) */
  preferredCategoryId: string | null;
  /** 수정 중인 지출의 카테고리가 보관됐을 때 선택된 채로 보여줄 칩 (새로 고를 수는 없어요) */
  archivedCategory?: { id: string; name: string };
  /** 볼 수만 있어요 (원래 날짜가 마감됨). 저장·삭제가 막혀요 */
  readOnly?: boolean;
  /** 저장. 실패하면 던져요 (폼이 오류를 보여주고 값을 지켜요) */
  onSave: (values: ExpenseFormValues) => Promise<void>;
  onCancel?: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  /** 다른 일(삭제)이 진행 중이라 저장·닫기를 막을 때 */
  busy?: boolean;
  /** 저장 버튼 옆 추가 동작 (수정 시트의 "삭제") */
  secondaryAction?: ReactNode;
  /** 폼 위쪽 안내 (마감 배지 등) */
  header?: ReactNode;
};

/**
 * 지출 입력·수정 폼 본체 (QUICK-ENTRY 2단계-B, EXPENSES 5). 날짜 → 카테고리 → 금액 → 메모 → 저장.
 * - <768: 금액은 `NumberKeypad`로 넣고 OS 키보드를 막아요. ≥768: `MoneyField` 직접 입력, 키패드 숨김 (INPUT-UX 1)
 * - 선택한 날짜가 마감됐거나 서버가 `DAY_CLOSED`를 돌려주면 안내 + 저장 비활성 (DOMAIN 5)
 * - 실패하면 값은 그대로 두고 필드 오류(`VALIDATION_ERROR` details) 또는 폼 안 알림을 보여줘요
 * 레이아웃은 슬롯 계약대로 루트 `flex min-h-0 flex-1 flex-col`, 하단 고정 `shrink-0 px-5 pb-5`예요.
 */
export function ExpenseForm({
  defaultValues,
  preferredCategoryId,
  archivedCategory,
  readOnly = false,
  onSave,
  onCancel,
  onDirtyChange,
  busy = false,
  secondaryAction,
  header,
}: ExpenseFormProps) {
  const today = useBusinessDate();
  const isWide = useMediaQuery(WIDE_QUERY);
  const ids = { closed: useId(), memoCount: useId(), category: useId() };
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [memoOpen, setMemoOpen] = useState(defaultValues.memo !== "");
  const [memoFocused, setMemoFocused] = useState(false);

  const form = useForm<ExpenseFormValues>({
    defaultValues,
    resolver: expenseFormResolver(today),
  });
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  // 쉘(입력 시트)이 닫기 전에 확인을 물을지 알아야 해요. RHF 폼 상태(외부 저장소)를 구독해서 바뀔 때만 알려요
  useEffect(
    () =>
      form.subscribe({
        formState: { isDirty: true },
        callback: (state) => onDirtyChange?.(state.isDirty ?? false),
      }),
    [form, onDirtyChange],
  );

  const date = useWatch({ control, name: "businessDate" });
  const validDate = IsoDateSchema.safeParse(date).success && date <= today;
  const closing = useQuery({ ...closingQueries.status(date), enabled: validDate });
  const dateClosed = validDate && closing.data?.status === "closed";
  const serverClosed = isDayClosedError(submitError);
  const closed = dateClosed || serverClosed;

  const categories = useQuery(expenseCategoryQueries.list());
  const categoryItems = categories.data?.items ?? [];
  const fallbackCategoryId = resolveDefaultCategoryId(categoryItems, preferredCategoryId);

  const pending = isSubmitting || busy;
  // 카테고리를 못 불러오면 저장할 수 없어요 (카테고리 영역이 로딩·오류를 보여줘요)
  const categoriesReady = categories.isSuccess && categoryItems.length > 0;
  const locked = readOnly || pending;
  const showKeypad = !isWide && !readOnly && !memoFocused;

  async function save(values: ExpenseFormValues) {
    setSubmitError(null);
    try {
      await onSave(values);
    } catch (error) {
      const fieldErrors =
        error instanceof ApiError && error.code === "VALIDATION_ERROR" ? (error.details ?? []) : [];
      let mapped = false;
      for (const detail of fieldErrors) {
        const field = detail.path[0];
        if (isExpenseFormField(field)) {
          setError(field, { type: "server", message: detail.message }, { shouldFocus: !mapped });
          mapped = true;
        }
      }
      if (!mapped) setSubmitError(error);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (closed || locked || !categoriesReady) {
      event.preventDefault();
      return;
    }
    // 고르지 않았으면 화면에 보이던 기본 카테고리로 저장해요 (기본값은 dirty가 아니에요)
    if (!getValues("categoryId") && fallbackCategoryId)
      setValue("categoryId", fallbackCategoryId, { shouldValidate: false });
    void handleSubmit(save)(event);
  }

  const categoryOptions: CategoryChipOption[] = categoryItems.map((category) => ({
    value: category.id,
    label: category.name,
  }));
  if (archivedCategory && !categoryItems.some((c) => c.id === archivedCategory.id)) {
    categoryOptions.unshift({
      value: archivedCategory.id,
      label: archivedCategory.name,
      hint: EXPENSE_FORM_TEXT.archivedCategory,
      disabled: true,
    });
  }

  const formError =
    submitError !== null && !serverClosed ? getErrorMessage(submitError) : undefined;

  return (
    <form noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pt-1 pb-4">
        {header}
        {closed ? <DayClosedNotice id={ids.closed} /> : null}

        <Controller
          control={control}
          name="businessDate"
          render={({ field, fieldState }) => (
            <DateField
              label={EXPENSE_FORM_TEXT.date}
              name={field.name}
              value={field.value}
              max={today}
              readOnly={locked}
              error={fieldState.error?.message}
              ref={field.ref}
              onBlur={field.onBlur}
              onChange={(value) => {
                setSubmitError(null);
                field.onChange(value);
              }}
            />
          )}
        />

        <div className="flex flex-col gap-1.5">
          <span id={ids.category} className="text-label text-text-sub">
            {EXPENSE_FORM_TEXT.category}
          </span>
          {categories.isPending ? (
            <LoadingState className="py-3" />
          ) : categories.isError ? (
            <ErrorState
              className="py-3"
              title="카테고리를 불러오지 못했어요"
              description={getErrorMessage(categories.error)}
              onRetry={() => void categories.refetch()}
            />
          ) : (
            <Controller
              control={control}
              name="categoryId"
              render={({ field, fieldState }) => (
                <>
                  <CategoryChips
                    aria-label={EXPENSE_FORM_TEXT.category}
                    options={categoryOptions}
                    value={field.value || fallbackCategoryId}
                    onChange={(value) => field.onChange(value ?? "")}
                    readOnly={locked}
                    invalid={Boolean(fieldState.error)}
                    describedBy={fieldState.error ? `${ids.category}-error` : undefined}
                  />
                  {fieldState.error ? (
                    <p id={`${ids.category}-error`} className="text-caption text-danger">
                      {fieldState.error.message}
                    </p>
                  ) : null}
                </>
              )}
            />
          )}
        </div>

        <Controller
          control={control}
          name="amount"
          render={({ field, fieldState }) => (
            <MoneyField
              label={EXPENSE_FORM_TEXT.amount}
              name={field.name}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              size={isWide ? "field" : "display"}
              readOnly={locked}
              error={fieldState.error?.message}
            />
          )}
        />

        {memoOpen ? (
          <Controller
            control={control}
            name="memo"
            render={({ field, fieldState }) => (
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`${ids.memoCount}-memo`} className="text-label text-text-sub">
                  {EXPENSE_FORM_TEXT.memo}
                </label>
                <textarea
                  id={`${ids.memoCount}-memo`}
                  name={field.name}
                  ref={field.ref}
                  value={field.value}
                  rows={2}
                  maxLength={MEMO_MAX}
                  readOnly={locked}
                  placeholder={EXPENSE_FORM_TEXT.memoPlaceholder}
                  aria-invalid={fieldState.error ? true : undefined}
                  aria-describedby={ids.memoCount}
                  onChange={(event) => field.onChange(event.target.value)}
                  onFocus={() => setMemoFocused(true)}
                  onBlur={() => {
                    setMemoFocused(false);
                    field.onBlur();
                  }}
                  className="min-h-20 w-full resize-none rounded-control bg-surface-sunken px-4 py-3 text-body text-text outline-none placeholder:text-text-sub focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                />
                <p id={ids.memoCount} className="flex justify-between text-caption text-text-sub">
                  <span className="text-danger">{fieldState.error?.message}</span>
                  <span className="num">
                    {field.value.length}/{MEMO_MAX}
                  </span>
                </p>
              </div>
            )}
          />
        ) : (
          <button
            type="button"
            disabled={locked}
            onClick={() => setMemoOpen(true)}
            className="-mx-2 flex min-h-11 items-center gap-1.5 self-start rounded-control px-2 text-label text-primary hover:bg-surface-sunken disabled:text-text-disabled"
          >
            <Plus className="size-4" aria-hidden="true" />
            {EXPENSE_FORM_TEXT.addMemo}
          </button>
        )}

        {formError ? (
          <p role="alert" className="rounded-control bg-danger-tint p-3 text-label text-text">
            {formError}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-col gap-3 px-5 pb-5">
        {showKeypad ? (
          <NumberKeypad
            disabled={locked}
            onInput={(action) =>
              setValue("amount", applyKeypadWon(getValues("amount"), action), {
                shouldDirty: true,
                shouldValidate: errors.amount !== undefined,
              })
            }
          />
        ) : null}
        <div className="flex gap-2">
          {isWide && onCancel ? (
            <Button
              variant="secondary"
              size="lg"
              className="flex-1"
              disabled={pending}
              onClick={onCancel}
            >
              {BTN.cancel}
            </Button>
          ) : null}
          <Button
            type="submit"
            size="lg"
            className="flex-1"
            loading={isSubmitting}
            disabled={closed || readOnly || busy || !categoriesReady}
            aria-describedby={closed ? ids.closed : undefined}
          >
            {BTN.save}
          </Button>
          {secondaryAction}
        </div>
      </div>
    </form>
  );
}
