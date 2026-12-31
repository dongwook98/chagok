"use client";

import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useId, useState } from "react";

import type { BusinessType, Store, TaxType } from "@chagok/contracts";
import {
  BUSINESS_TYPE_LABELS,
  BUSINESS_TYPES,
  TAX_TYPE_LABELS,
  TAX_TYPES,
  UpdateStoreInputSchema,
} from "@chagok/contracts";

import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN, SETTINGS } from "@/shared/config";
import { applyKeypadWon, useMediaQuery, WIDE_QUERY } from "@/shared/lib";
import {
  Button,
  Card,
  ErrorState,
  LoadingState,
  MoneyField,
  NumberKeypad,
  TextField,
} from "@/shared/ui";

import { storeQueries } from "../api/store.queries";
import { useUpdateStore } from "../api/use-update-store";
import { ChoiceChips } from "./ChoiceChips";

type Values = Pick<Store, "name" | "businessType" | "taxType" | "defaultStartingCash">;
type Field = keyof Values;
type FieldErrors = Partial<Record<Field, string>>;

const FIELDS: readonly Field[] = ["name", "businessType", "taxType", "defaultStartingCash"];
const isField = (value: unknown): value is Field => FIELDS.some((field) => field === value);

/** 1 매장 정보 카드 (SETTINGS 2·5). 조회가 끝나면 저장된 값으로 폼이 채워지고, 바뀐 게 있을 때만 저장할 수 있어요 */
export function StoreInfoCard() {
  const store = useQuery(storeQueries.detail());
  return (
    <Card as="section" aria-labelledby="settings-store-title" className="flex flex-col gap-5">
      <h2 id="settings-store-title" className="text-title-3 text-text">
        {SETTINGS.cards.store}
      </h2>
      {store.isPending ? (
        <LoadingState className="py-6" />
      ) : store.isError ? (
        <ErrorState
          className="py-6"
          title={SETTINGS.loadError}
          description={getErrorMessage(store.error)}
          onRetry={() => void store.refetch()}
        />
      ) : (
        <StoreInfoForm store={store.data} />
      )}
    </Card>
  );
}

/**
 * 저장된 값 위에 사용자가 바꾼 필드(`draft`)만 얹어서 보여줘요 (렌더 중 계산, effect 없음).
 * 저장이 끝나면 `draft`를 비우고, 저장된 값이 바뀌어도(다른 곳에서 갱신) 건드리지 않은 필드는 따라가요.
 */
function StoreInfoForm({ store }: { store: Store }) {
  const ids = { type: useId(), tax: useId() };
  const isWide = useMediaQuery(WIDE_QUERY);
  const update = useUpdateStore();
  const [draft, setDraft] = useState<Partial<Values>>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [keypadOpen, setKeypadOpen] = useState(false);

  const values: Values = {
    name: draft.name ?? store.name,
    businessType: draft.businessType ?? store.businessType,
    taxType: draft.taxType ?? store.taxType,
    defaultStartingCash: draft.defaultStartingCash ?? store.defaultStartingCash,
  };
  const isDirty = FIELDS.some((field) => values[field] !== store[field]);

  function change<F extends Field>(field: F, value: Values[F]) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isDirty || update.isPending) return;
    // 바꾼 필드만 보내요. 전부 보내면 다른 기기에서 바꾼 값을 옛 값으로 되돌려요
    const changed: Partial<Values> = Object.fromEntries(
      FIELDS.filter((field) => values[field] !== store[field]).map((field) => [
        field,
        values[field],
      ]),
    );
    const parsed = UpdateStoreInputSchema.safeParse(changed);
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (isField(field) && !next[field]) next[field] = issue.message;
      }
      setErrors(next);
      return;
    }
    setFormError(null);
    update.mutate(parsed.data, {
      onSuccess: () => {
        setDraft({});
        setErrors({});
      },
      onError: (error) => {
        const details = error instanceof ApiError ? (error.details ?? []) : [];
        const next: FieldErrors = {};
        for (const detail of details) {
          const field = detail.path[0];
          if (isField(field) && !next[field]) next[field] = detail.message;
        }
        if (Object.keys(next).length > 0) setErrors(next);
        else setFormError(getErrorMessage(error));
      },
    });
  }

  const typeErrorId = `${ids.type}-error`;
  const taxErrorId = `${ids.tax}-error`;
  const taxHintId = `${ids.tax}-hint`;
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField
        label={SETTINGS.label.name}
        name="name"
        value={values.name}
        onChange={(value) => change("name", value)}
        error={errors.name}
        disabled={update.isPending}
        autoComplete="off"
      />

      <div className="flex flex-col gap-1.5">
        <span id={ids.type} className="text-label text-text-sub">
          {SETTINGS.label.businessType}
        </span>
        <ChoiceChips
          options={BUSINESS_TYPES}
          labels={BUSINESS_TYPE_LABELS}
          value={values.businessType}
          onChange={(value: BusinessType) => change("businessType", value)}
          labelledBy={ids.type}
          disabled={update.isPending}
          invalid={Boolean(errors.businessType)}
          describedBy={errors.businessType ? typeErrorId : undefined}
        />
        {errors.businessType ? (
          <p id={typeErrorId} className="text-caption text-danger">
            {errors.businessType}
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <span id={ids.tax} className="text-label text-text-sub">
          {SETTINGS.label.taxType}
        </span>
        <ChoiceChips
          options={TAX_TYPES}
          labels={TAX_TYPE_LABELS}
          value={values.taxType}
          onChange={(value: TaxType) => change("taxType", value)}
          labelledBy={ids.tax}
          disabled={update.isPending}
          invalid={Boolean(errors.taxType)}
          describedBy={errors.taxType ? `${taxHintId} ${taxErrorId}` : taxHintId}
        />
        <p id={taxHintId} className="text-caption text-text-sub">
          {SETTINGS.taxTypeHint}
        </p>
        {errors.taxType ? (
          <p id={taxErrorId} className="text-caption text-danger">
            {errors.taxType}
          </p>
        ) : null}
      </div>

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
        <MoneyField
          label={SETTINGS.label.defaultStartingCash}
          name="defaultStartingCash"
          value={values.defaultStartingCash}
          onChange={(value) => change("defaultStartingCash", value)}
          error={errors.defaultStartingCash}
          hint={SETTINGS.startingCashHint}
          disabled={update.isPending}
        />
        {!isWide && keypadOpen ? (
          // 키를 눌러도 입력창 포커스를 유지해요 (포커스가 빠지면 키패드가 닫혀요)
          <div onMouseDown={(event) => event.preventDefault()}>
            <NumberKeypad
              disabled={update.isPending}
              onInput={(action) =>
                change("defaultStartingCash", applyKeypadWon(values.defaultStartingCash, action))
              }
            />
          </div>
        ) : null}
      </div>

      {formError ? (
        <p role="alert" className="rounded-control bg-danger-tint p-3 text-label text-text">
          {formError}
        </p>
      ) : null}

      <Button type="submit" size="lg" disabled={!isDirty} loading={update.isPending}>
        {BTN.save}
      </Button>
    </form>
  );
}
