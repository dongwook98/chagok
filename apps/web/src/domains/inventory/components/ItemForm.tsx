"use client";

import { useEffect, useState } from "react";
import { type Control, Controller, type Resolver, useForm, useWatch } from "react-hook-form";

import {
  INVENTORY_UNIT_LABELS,
  INVENTORY_UNITS,
  type InventoryItem,
  type InventoryUnit,
} from "@chagok/contracts";

import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN, CONFIRM, STOCK } from "@/shared/config";
import { hasAtMostTwoDecimals } from "@/shared/lib";
import { Button, ConfirmDialog, SegmentedControl, type SegmentedOption } from "@/shared/ui";

import {
  useAddInventoryItem,
  useDeleteInventoryItem,
  useUpdateInventoryItem,
} from "../api/use-inventory-item-mutations";
import {
  isItemFormField,
  itemFormDefaults,
  type ItemFormValues,
  parseItemForm,
} from "../model/item-form";
import { TextField } from "./TextField";

const UNIT_OPTIONS: readonly SegmentedOption<InventoryUnit>[] = INVENTORY_UNITS.map((unit) => ({
  value: unit,
  label: INVENTORY_UNIT_LABELS[unit],
}));

type ItemFormProps = {
  /** 없으면 추가, 있으면 편집 (편집에서는 현재 수량을 바꾸지 않아요 — 조정으로만) */
  item?: InventoryItem;
  /** 저장·삭제 성공 후. 시트 닫기는 호출하는 쪽이 해요 */
  onDone: () => void;
  onDirtyChange?: (isDirty: boolean) => void;
  /** 저장·삭제 중에는 시트 닫기를 막아요 (INPUT-UX 4) */
  onBusyChange?: (isBusy: boolean) => void;
};

/** 수량 입력은 숫자·소수점 한 번·둘째 자리까지만 받아요. 넘치는 입력은 무시해요 */
function acceptQuantity(raw: string, previous: string): string {
  return hasAtMostTwoDecimals(raw) && (raw.split(".")[0] ?? "").length <= 8 ? raw : previous;
}

/**
 * 품목 추가·편집 폼 (INVENTORY 5). RHF + contracts 스키마 검증(`parseItemForm`).
 * Tab 순서: 이름 → 단위 → (추가일 때) 현재 수량 → 최소 수량 → 저장 → 삭제.
 * 서버 `VALIDATION_ERROR`의 `details[].path`는 필드 오류로, 그 밖의 오류는 폼 안 알림으로 보여줘요 (값 보존).
 */
export function ItemForm({ item, onDone, onDirtyChange, onBusyChange }: ItemFormProps) {
  const resolver: Resolver<ItemFormValues> = (values) => {
    const result = item ? parseItemForm(values, "edit") : parseItemForm(values, "create");
    if (result.ok) return { values, errors: {} };
    const errors = Object.fromEntries(
      Object.entries(result.errors).map(([field, message]) => [
        field,
        { type: "validation", message },
      ]),
    );
    return { values: {}, errors };
  };
  const {
    control,
    register,
    handleSubmit,
    setError,
    subscribe,
    formState: { errors },
  } = useForm<ItemFormValues>({ defaultValues: itemFormDefaults(item), resolver });
  const add = useAddInventoryItem();
  const update = useUpdateInventoryItem();
  const remove = useDeleteInventoryItem();
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isSaving = add.isPending || update.isPending;
  const unitLabel = INVENTORY_UNIT_LABELS[useWatch({ control, name: "unit" })];

  // RHF 폼 상태(외부 스토어) 구독: dirty가 바뀌면 시트에 알려요 (닫기 확인용)
  useEffect(
    () =>
      subscribe({
        formState: { isDirty: true },
        callback: ({ isDirty }) => onDirtyChange?.(isDirty === true),
      }),
    [subscribe, onDirtyChange],
  );

  function busy(next: boolean) {
    onBusyChange?.(next);
  }

  function handleError(error: unknown) {
    busy(false);
    if (error instanceof ApiError && error.code === "VALIDATION_ERROR" && error.details) {
      let mapped = false;
      for (const detail of error.details) {
        const field = detail.path[0];
        if (isItemFormField(field)) {
          setError(field, { type: "server", message: detail.message }, { shouldFocus: !mapped });
          mapped = true;
        }
      }
      if (mapped) return;
    }
    setFormError(getErrorMessage(error));
  }

  const submit = handleSubmit((values) => {
    setFormError(null);
    const success = () => {
      busy(false);
      onDirtyChange?.(false);
      onDone();
    };
    busy(true);
    if (item) {
      const result = parseItemForm(values, "edit");
      if (!result.ok) return busy(false);
      update.mutate(
        { id: item.id, input: result.input },
        { onSuccess: success, onError: handleError },
      );
    } else {
      const result = parseItemForm(values, "create");
      if (!result.ok) return busy(false);
      add.mutate(result.input, { onSuccess: success, onError: handleError });
    }
  });

  function confirmDelete() {
    if (!item) return;
    busy(true);
    remove.mutate(item.id, {
      onSuccess: () => {
        busy(false);
        setConfirmingDelete(false);
        onDirtyChange?.(false);
        onDone();
      },
      onError: () => {
        busy(false);
        setConfirmingDelete(false);
      },
    });
  }

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit} noValidate>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pt-1 pb-4">
        <TextField
          label={STOCK.item.name}
          placeholder={STOCK.item.namePlaceholder}
          error={errors.name?.message}
          {...register("name")}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-label text-text-sub">{STOCK.item.unit}</span>
          <Controller
            control={control}
            name="unit"
            render={({ field }) => (
              <SegmentedControl
                aria-label={STOCK.item.unit}
                options={UNIT_OPTIONS}
                value={field.value}
                onChange={field.onChange}
                className="w-full [&>button]:flex-1"
              />
            )}
          />
          {errors.unit?.message ? (
            <p className="text-caption text-danger">{errors.unit.message}</p>
          ) : null}
        </div>
        {item ? null : (
          <QuantityInput
            control={control}
            name="quantity"
            label={STOCK.item.quantity}
            unitLabel={unitLabel}
            error={errors.quantity?.message}
          />
        )}
        <QuantityInput
          control={control}
          name="minQuantity"
          label={STOCK.item.minQuantity}
          unitLabel={unitLabel}
          error={errors.minQuantity?.message}
        />
        {formError ? (
          <p
            role="alert"
            className="rounded-control bg-danger-tint px-4 py-3 text-label text-danger"
          >
            {formError}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 gap-2 px-5 pb-5">
        <Button
          type="submit"
          size="lg"
          className="flex-1"
          loading={isSaving}
          disabled={remove.isPending}
        >
          {BTN.save}
        </Button>
        {item ? (
          <Button
            variant="danger"
            size="lg"
            onClick={() => setConfirmingDelete(true)}
            disabled={isSaving || remove.isPending}
          >
            {BTN.delete}
          </Button>
        ) : null}
      </div>
      {item ? (
        <ConfirmDialog
          open={confirmingDelete}
          {...CONFIRM.deleteItem(item.name)}
          confirmLabel={BTN.delete}
          loading={remove.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setConfirmingDelete(false)}
        />
      ) : null}
    </form>
  );
}

function QuantityInput({
  control,
  name,
  label,
  unitLabel,
  error,
}: {
  control: Control<ItemFormValues>;
  name: "quantity" | "minQuantity";
  label: string;
  unitLabel: string;
  error?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <TextField
          ref={field.ref}
          name={field.name}
          label={label}
          inputMode="decimal"
          placeholder="0"
          value={field.value}
          onBlur={field.onBlur}
          onChange={(event) =>
            field.onChange(acceptQuantity(event.target.value.trim(), field.value))
          }
          error={error}
          numeric
          suffix={unitLabel}
        />
      )}
    />
  );
}
