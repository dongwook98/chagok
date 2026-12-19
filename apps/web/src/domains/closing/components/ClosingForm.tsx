"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { CloseDayInputSchema, type Closing } from "@chagok/contracts";

import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN, CLOSING, CONFIRM } from "@/shared/config";
import { cn, formatKstDateTime, formatMonthDay, formatWon } from "@/shared/lib";
import { Button, Card, ConfirmDialog, MoneyField, toast } from "@/shared/ui";

import { isConflictError, useCloseDay, useReopenDay } from "../api/closing.mutations";
import { cashDiffOf, cashExpectedOf } from "../model/cash";
import { CashSummary } from "./CashSummary";
import { ClosingMemoField } from "./ClosingMemoField";
import { ClosingTotalsCard } from "./ClosingTotalsCard";

type ClosingFormProps = {
  closing: Closing;
  /** 카드 제목에 쓰는 날: "오늘" 또는 "12월 17일" */
  dayLabel: string;
  /** 다른 날짜를 불러오는 중 (이전 값을 보여주는 동안). 마감·재오픈을 막아요 */
  busy: boolean;
  /** 재오픈 직후에 마운트됐으면 시작 시재 필드로 포커스 (CLOSING 6) */
  focusStartingCash: boolean;
  onStartingCashFocused: () => void;
  /** 마감 성공 (상태 배지로 포커스) */
  onClosed: () => void;
  /** 재오픈 성공 (다시 그려진 폼의 시작 시재로 포커스) */
  onReopened: () => void;
};

const FIELD_NAMES = ["startingCash", "cashCounted", "memo"] as const;
type FieldName = (typeof FIELD_NAMES)[number];

function isFieldName(name: unknown): name is FieldName {
  return FIELD_NAMES.some((field) => field === name);
}

/**
 * 마감 화면 본문 (CLOSING 2·3·6): 오늘 합계 · 현금 시재 · 메모 카드와 마감하기/다시 열기.
 * - `open`·`reopened`: 편집 가능. 예상 현금·차액은 렌더 중에 계산해요 (서버도 같은 규칙으로 저장)
 * - `closed`: 읽기 전용, 서버 스냅샷 값을 그대로 보여줘요
 * 상태가 바뀌면 부모가 `key`로 다시 마운트해서 기본값(시작 시재·이전 마감 값)을 새로 채워요.
 */
export function ClosingForm({
  closing,
  dayLabel,
  busy,
  focusStartingCash,
  onStartingCashFocused,
  onClosed,
  onReopened,
}: ClosingFormProps) {
  const readOnly = closing.status === "closed";
  const closeDay = useCloseDay();
  const reopenDay = useReopenDay();
  const [confirmOpen, setConfirmOpen] = useState(false);
  /** 폼 상단 알림 문구. CONFLICT는 훅이 토스트로 알려요(그 사이 폼이 읽기 전용으로 다시 그려져서) */
  const [submitError, setSubmitError] = useState<string | null>(null);
  const startingCashRef = useRef<HTMLInputElement | null>(null);
  const cashTitleId = useId();
  const memoTitleId = useId();

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm({
    resolver: zodResolver(CloseDayInputSchema),
    defaultValues: {
      startingCash: closing.startingCash,
      // 마감 전에는 아직 세지 않았어요(빈 칸). 다시 연 날은 이전 마감 값으로 채워요
      cashCounted: closing.status === "open" ? null : closing.cashCounted,
      memo: closing.memo ?? "",
    },
  });
  const startingCash = useWatch({ control, name: "startingCash" });
  const cashCounted = useWatch({ control, name: "cashCounted" });

  const cashExpected = readOnly
    ? closing.cashExpected
    : cashExpectedOf(startingCash, closing.salesByMethod.cash);
  const cashDiff = readOnly ? closing.cashDiff : cashDiffOf(cashCounted ?? null, cashExpected);

  // 재오픈 뒤 다시 그려지면 시작 시재로 포커스 (DOM 포커스 동기화라서 effect예요)
  useEffect(() => {
    if (!focusStartingCash) return;
    startingCashRef.current?.focus();
    onStartingCashFocused();
  }, [focusStartingCash, onStartingCashFocused]);

  const submit = handleSubmit(async (input) => {
    setSubmitError(null);
    try {
      await closeDay.mutateAsync({
        date: closing.date,
        input: { ...input, memo: input.memo || null },
      });
      onClosed();
    } catch (error) {
      const details =
        error instanceof ApiError && error.code === "VALIDATION_ERROR" ? (error.details ?? []) : [];
      if (isConflictError(error)) return;
      const unmapped: string[] = [];
      for (const detail of details) {
        const name = detail.path[0];
        if (isFieldName(name)) setError(name, { message: detail.message }, { shouldFocus: true });
        else unmapped.push(detail.message);
      }
      // 필드에 붙지 않는 오류(날짜 등)는 서버가 준 사유를 그대로, 사유가 없으면 일반 문구
      if (details.length === 0) setSubmitError(getErrorMessage(error));
      else if (unmapped.length > 0) setSubmitError(unmapped.join(" "));
    }
  });

  async function reopen() {
    try {
      await reopenDay.mutateAsync(closing.date);
      setConfirmOpen(false);
      onReopened();
    } catch (error) {
      setConfirmOpen(false);
      if (!isConflictError(error)) toast.error(getErrorMessage(error));
    }
  }

  const closedAt = closing.closedAt ? formatKstDateTime(closing.closedAt) : null;
  const pending = isSubmitting || closeDay.isPending;

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={busy || undefined}
      // 다른 날짜를 불러오는 동안 이전 날 값에 입력하면 새 날짜가 오면서 사라지니 막아요
      inert={busy}
      className={cn(
        "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12 lg:gap-6",
        busy && "opacity-60",
      )}
    >
      {readOnly && closedAt ? (
        <p className="flex items-center gap-2 rounded-control bg-primary-tint px-4 py-3 text-label text-text md:col-span-2 lg:col-span-12">
          <Lock className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {CLOSING.closedAt(closedAt.date, closedAt.time)}
        </p>
      ) : null}
      {submitError ? (
        <p
          role="alert"
          className="rounded-control bg-danger-tint px-4 py-3 text-label text-text md:col-span-2 lg:col-span-12"
        >
          {submitError}
        </p>
      ) : null}

      <ClosingTotalsCard closing={closing} dayLabel={dayLabel} className="lg:col-span-5" />

      <Card
        as="section"
        aria-labelledby={cashTitleId}
        className="flex flex-col gap-4 lg:col-span-7"
      >
        <h2 id={cashTitleId} className="text-title-3 text-text">
          {CLOSING.cashTitle}
        </h2>
        <Controller
          control={control}
          name="startingCash"
          render={({ field, fieldState }) => (
            <MoneyField
              ref={(node) => {
                field.ref(node);
                startingCashRef.current = node;
              }}
              typing
              label={CLOSING.startingCash}
              name={field.name}
              value={readOnly ? closing.startingCash : field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              readOnly={readOnly}
            />
          )}
        />
        <dl className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-label text-text-sub">{CLOSING.cashSales}</dt>
            <dd className="num text-body-strong text-text">
              {formatWon(closing.salesByMethod.cash)}
            </dd>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-body-strong text-text">{CLOSING.cashExpected}</dt>
            <dd className="num text-body-strong text-text">{formatWon(cashExpected)}</dd>
          </div>
        </dl>
        <Controller
          control={control}
          name="cashCounted"
          render={({ field, fieldState }) => (
            <MoneyField
              ref={field.ref}
              typing
              allowEmpty
              label={CLOSING.cashCounted}
              name={field.name}
              value={readOnly ? closing.cashCounted : (field.value ?? null)}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              readOnly={readOnly}
              required
            />
          )}
        />
        <CashSummary cashExpected={cashExpected} cashDiff={cashDiff} />
        <p className="text-caption text-text-sub">{CLOSING.cashNotice}</p>
      </Card>

      <Card
        as="section"
        aria-labelledby={memoTitleId}
        className="flex flex-col gap-4 md:col-span-2 lg:col-span-12"
      >
        <h2 id={memoTitleId} className="text-title-3 text-text">
          {CLOSING.memoTitle}
        </h2>
        <Controller
          control={control}
          name="memo"
          render={({ field, fieldState }) => (
            <ClosingMemoField
              ref={field.ref}
              name={field.name}
              labelledBy={memoTitleId}
              value={readOnly ? (closing.memo ?? "") : (field.value ?? "")}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              readOnly={readOnly}
            />
          )}
        />
      </Card>

      {/* 모바일: 폼 전체 구간에서 하단 탭 바로 위에 고정 (sticky). 데스크탑: 메모 카드 아래 우측 */}
      <div className="sticky bottom-tabbar z-10 md:col-span-2 lg:static lg:col-span-12 lg:flex lg:justify-end">
        {readOnly ? (
          <Button
            variant="secondary"
            size="lg"
            className="w-full lg:w-auto"
            disabled={busy}
            onClick={() => setConfirmOpen(true)}
          >
            {BTN.reopen}
          </Button>
        ) : (
          <Button
            type="submit"
            size="lg"
            className="w-full lg:w-auto"
            loading={pending}
            disabled={busy}
          >
            {closing.status === "reopened" ? BTN.closeDayAgain : BTN.closeDay}
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        {...CONFIRM.reopen(formatMonthDay(closing.date))}
        confirmLabel={BTN.reopenConfirm}
        tone="primary"
        loading={reopenDay.isPending}
        onConfirm={() => void reopen()}
        onCancel={() => setConfirmOpen(false)}
      />
    </form>
  );
}
