"use client";

import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";

import {
  CreateExpenseCategoryInputSchema,
  type ExpenseCategory,
  UpdateExpenseCategoryInputSchema,
} from "@chagok/contracts";

import {
  expenseCategoryQueries,
  useAddExpenseCategory,
  useDeleteExpenseCategory,
  useUpdateExpenseCategory,
} from "@/domains/expenses";
import { ApiError, getErrorMessage } from "@/shared/api";
import { BTN, CONFIRM, ERR, SETTINGS } from "@/shared/config";
import { Button, Card, ConfirmDialog, ErrorState, LoadingState, TextField } from "@/shared/ui";

import { useReorderExpenseCategories } from "../api/use-reorder-expense-categories";
import { CategoryRow } from "./CategoryRow";
import { RenameRow } from "./RenameRow";

/** 필드 오류 문구: 서버가 `details`로 사유를 주면 그것, 아니면 `getErrorMessage` */
function fieldMessage(error: unknown): string {
  if (error instanceof ApiError && error.details?.[0]) return error.details[0].message;
  return getErrorMessage(error);
}

function firstIssue(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.success ? undefined : (result.error?.issues[0]?.message ?? ERR.VALIDATION_ERROR);
}

/** 다음 렌더 뒤에 포커스를 둘 곳. 목록이 바뀌고 나서 DOM에서 찾아요 */
type FocusRequest =
  | { kind: "rename"; id: string }
  | { kind: "move"; id: string; direction: "up" | "down" }
  | { kind: "delete"; id: string; index: number };

/** 2 지출 카테고리 카드 (SETTINGS 2·5). 순서(위·아래)·이름 인라인 수정·삭제(확인)·추가 */
export function ExpenseCategoryCard() {
  const categories = useQuery(expenseCategoryQueries.list());
  return (
    <Card as="section" aria-labelledby="settings-categories-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="settings-categories-title" className="text-title-3 text-text">
          {SETTINGS.cards.categories}
        </h2>
        <p className="text-caption text-text-sub">{SETTINGS.categoriesHint}</p>
      </div>
      {categories.isPending ? (
        <LoadingState className="py-6" />
      ) : categories.isLoadingError ? (
        <ErrorState
          className="py-6"
          title={SETTINGS.loadError}
          description={getErrorMessage(categories.error)}
          onRetry={() => void categories.refetch()}
        />
      ) : (
        <CategoryManager items={categories.data.items} />
      )}
    </Card>
  );
}

function CategoryManager({ items }: { items: ExpenseCategory[] }) {
  const addCategory = useAddExpenseCategory();
  const updateCategory = useUpdateExpenseCategory();
  const deleteCategory = useDeleteExpenseCategory();
  const reorder = useReorderExpenseCategories();

  const reasonId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; error?: string } | null>(null);
  const [deleting, setDeleting] = useState<{ category: ExpenseCategory; index: number } | null>(
    null,
  );
  const [announcement, setAnnouncement] = useState("");
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<string | undefined>();

  const handledFocus = useRef<FocusRequest | null>(null);

  // 목록·편집 상태가 바뀐 뒤 포커스를 옮겨요 (DOM 동기화라서 effect가 맞아요). 요청마다 한 번만 처리해요
  useEffect(() => {
    if (!focusRequest || handledFocus.current === focusRequest) return;
    const list = listRef.current;
    if (!list) return;
    if (focusRequest.kind === "delete") {
      // 서버 응답과 목록 갱신이 한 렌더에 오지 않을 수 있어서, 지운 행이 사라질 때까지 기다려요
      if (list.querySelector(`[data-row-id="${focusRequest.id}"]`)) return;
      handledFocus.current = focusRequest;
      const row = list.querySelector<HTMLElement>(`[data-row-index="${focusRequest.index}"]`);
      (row?.querySelector<HTMLElement>('[data-action="delete"]') ?? addInputRef.current)?.focus();
      return;
    }
    handledFocus.current = focusRequest;
    const row = list.querySelector<HTMLElement>(`[data-row-id="${focusRequest.id}"]`);
    if (focusRequest.kind === "rename") {
      row?.querySelector<HTMLElement>('[data-action="rename"]')?.focus();
      return;
    }
    const preferred = row?.querySelector<HTMLButtonElement>(
      `[data-action="${focusRequest.direction}"]`,
    );
    const other = row?.querySelector<HTMLButtonElement>(
      `[data-action="${focusRequest.direction === "up" ? "down" : "up"}"]`,
    );
    (preferred && !preferred.disabled ? preferred : other)?.focus();
  }, [focusRequest, items]);

  function move(index: number, direction: "up" | "down") {
    if (reorder.isPending) return;
    const current = items[index];
    const neighbour = items[direction === "up" ? index - 1 : index + 1];
    if (!current || !neighbour) return;
    reorder.mutate(
      { categories: items, index, direction },
      {
        onSuccess: () => {
          const order = direction === "up" ? index : index + 2;
          setAnnouncement(SETTINGS.category.moved(current.name, order));
          setFocusRequest({ kind: "move", id: current.id, direction });
        },
      },
    );
  }

  function submitRename(category: ExpenseCategory, name: string) {
    const input = { name };
    const invalid = firstIssue(UpdateExpenseCategoryInputSchema.safeParse(input));
    if (invalid) {
      setRenaming({ id: category.id, error: invalid });
      return;
    }
    if (name.trim() === category.name) {
      closeRename(category.id);
      return;
    }
    updateCategory.mutate(
      { id: category.id, input },
      {
        onSuccess: () => closeRename(category.id),
        onError: (error) => setRenaming({ id: category.id, error: fieldMessage(error) }),
      },
    );
  }

  function closeRename(id: string) {
    setRenaming(null);
    setFocusRequest({ kind: "rename", id });
  }

  async function confirmDelete() {
    if (!deleting) return;
    const { category, index } = deleting;
    try {
      await deleteCategory.mutateAsync(category.id);
      setDeleting(null);
      setFocusRequest({ kind: "delete", id: category.id, index });
    } catch {
      // 오류 토스트와 목록 새로고침은 훅이 해요. 확인창은 닫아요
      setDeleting(null);
    }
  }

  function submitAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (addCategory.isPending) return;
    const input = { name: newName };
    const invalid = firstIssue(CreateExpenseCategoryInputSchema.safeParse(input));
    if (invalid) {
      setAddError(invalid);
      return;
    }
    addCategory.mutate(input, {
      onSuccess: () => {
        setNewName("");
        setAddError(undefined);
      },
      onError: (error) => setAddError(fieldMessage(error)),
    });
  }

  const onlyOne = items.length <= 1;
  return (
    <>
      <ul ref={listRef} aria-label={SETTINGS.category.list} className="flex flex-col">
        {items.map((category, index) =>
          renaming?.id === category.id ? (
            <RenameRow
              key={category.id}
              category={category}
              pending={updateCategory.isPending}
              error={renaming.error}
              onSubmit={(name) => submitRename(category, name)}
              onCancel={() => closeRename(category.id)}
              onEdit={() => setRenaming((current) => (current ? { id: current.id } : current))}
            />
          ) : (
            <CategoryRow
              key={category.id}
              category={category}
              index={index}
              isFirst={index === 0}
              isLast={index === items.length - 1}
              lastReasonId={onlyOne ? reasonId : undefined}
              onMove={(direction) => move(index, direction)}
              onRename={() => setRenaming({ id: category.id })}
              onDelete={() => setDeleting({ category, index })}
            />
          ),
        )}
      </ul>
      {onlyOne ? (
        <p id={reasonId} className="text-caption text-text-sub">
          {ERR.CONFLICT_LAST_CATEGORY}
        </p>
      ) : null}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <form noValidate onSubmit={submitAdd} className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <TextField
            ref={addInputRef}
            label={SETTINGS.label.newCategory}
            hideLabel
            placeholder={SETTINGS.label.newCategory}
            value={newName}
            onChange={(value) => {
              setNewName(value);
              setAddError(undefined);
            }}
            error={addError}
            disabled={addCategory.isPending}
            autoComplete="off"
          />
        </div>
        <Button type="submit" size="lg" variant="secondary" loading={addCategory.isPending}>
          {BTN.add}
        </Button>
      </form>

      <ConfirmDialog
        open={deleting !== null}
        {...(deleting
          ? CONFIRM.deleteCategory(deleting.category.name)
          : { title: "", description: "" })}
        confirmLabel={BTN.delete}
        loading={deleteCategory.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
