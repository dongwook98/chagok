"use client";

import { useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { CreateFixedCostInput, FixedCost, UpdateFixedCostInput } from "@chagok/contracts";

import { getErrorMessage } from "@/shared/api";
import { BTN, CONFIRM, SETTINGS } from "@/shared/config";
import { formatWon } from "@/shared/lib";
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/shared/ui";

import { fixedCostQueries } from "../api/fixed-costs.queries";
import {
  useAddFixedCost,
  useDeleteFixedCost,
  useUpdateFixedCost,
} from "../api/use-fixed-cost-mutations";
import { FixedCostForm } from "./FixedCostForm";

const ICON_BUTTON =
  "duration-fast flex size-11 shrink-0 items-center justify-center rounded-control text-text-sub transition-colors ease-standard hover:bg-surface-sunken hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** 열린 폼은 하나뿐이에요. 다른 폼을 열면 먼저 열린 폼은 닫혀요 */
type Editing = { kind: "add" } | { kind: "edit"; id: string };

/** 다음 렌더 뒤에 포커스를 둘 곳. 목록이 바뀌고 나서 DOM에서 찾아요 */
type FocusRequest =
  { kind: "edit"; id: string } | { kind: "add" } | { kind: "delete"; id: string; index: number };

/** 3 월 고정비 카드 (SETTINGS 2·5). 이름·월 금액 목록, 인라인 추가·수정, 삭제(확인) */
export function FixedCostCard() {
  const fixedCosts = useQuery(fixedCostQueries.list());
  return (
    <Card as="section" aria-labelledby="settings-fixed-costs-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="settings-fixed-costs-title" className="text-title-3 text-text">
          {SETTINGS.cards.fixedCosts}
        </h2>
        <p className="text-caption text-text-sub">{SETTINGS.fixedCostsHint}</p>
      </div>
      {fixedCosts.isPending ? (
        <LoadingState className="py-6" />
      ) : fixedCosts.isError ? (
        <ErrorState
          className="py-6"
          title={SETTINGS.loadError}
          description={getErrorMessage(fixedCosts.error)}
          onRetry={() => void fixedCosts.refetch()}
        />
      ) : (
        <FixedCostManager items={fixedCosts.data.items} />
      )}
    </Card>
  );
}

function FixedCostManager({ items }: { items: FixedCost[] }) {
  const addCost = useAddFixedCost();
  const updateCost = useUpdateFixedCost();
  const deleteCost = useDeleteFixedCost();

  const listRef = useRef<HTMLUListElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const handledFocus = useRef<FocusRequest | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const [deleting, setDeleting] = useState<{ cost: FixedCost; index: number } | null>(null);

  // 폼이 닫히거나 행이 지워진 뒤 포커스를 옮겨요 (DOM 동기화라서 effect가 맞아요). 요청마다 한 번만 처리해요
  useEffect(() => {
    if (!focusRequest || handledFocus.current === focusRequest) return;
    const list = listRef.current;
    if (focusRequest.kind === "add") {
      handledFocus.current = focusRequest;
      addButtonRef.current?.focus();
      return;
    }
    if (focusRequest.kind === "delete") {
      // 서버 응답과 목록 갱신이 한 렌더에 오지 않을 수 있어서, 지운 행이 사라질 때까지 기다려요.
      // 마지막 행이면 목록 자체가 사라져서 추가 버튼으로 가요
      if (list?.querySelector(`[data-row-id="${focusRequest.id}"]`)) return;
      handledFocus.current = focusRequest;
      const row = list?.querySelector<HTMLElement>(`[data-row-index="${focusRequest.index}"]`);
      (row?.querySelector<HTMLElement>('[data-action="delete"]') ?? addButtonRef.current)?.focus();
      return;
    }
    if (!list) return;
    handledFocus.current = focusRequest;
    const row = list.querySelector<HTMLElement>(`[data-row-id="${focusRequest.id}"]`);
    row?.querySelector<HTMLElement>('[data-action="edit"]')?.focus();
  }, [focusRequest, items, editing]);

  /** 저장 중에는 다른 폼을 열지 않아요. 열면 앞 요청이 끝날 때 새 폼까지 닫혀서 입력이 사라져요 */
  function openForm(next: Editing) {
    if (!addCost.isPending && !updateCost.isPending) setEditing(next);
  }

  function closeForm(request: FocusRequest) {
    setEditing(null);
    setFocusRequest(request);
  }

  function saveNew(input: CreateFixedCostInput, onError: (e: unknown) => void) {
    addCost.mutate(input, {
      onSuccess: () => closeForm({ kind: "add" }),
      onError,
    });
  }

  function saveEdit(cost: FixedCost, input: UpdateFixedCostInput, onError: (e: unknown) => void) {
    updateCost.mutate(
      { id: cost.id, input },
      { onSuccess: () => closeForm({ kind: "edit", id: cost.id }), onError },
    );
  }

  async function confirmDelete() {
    if (!deleting) return;
    const { cost, index } = deleting;
    try {
      await deleteCost.mutateAsync(cost.id);
      setDeleting(null);
      setFocusRequest({ kind: "delete", id: cost.id, index });
    } catch {
      // 오류 토스트와 목록 새로고침은 훅이 해요. 확인창은 닫아요
      setDeleting(null);
    }
  }

  return (
    <>
      {items.length === 0 && editing?.kind !== "add" ? (
        <EmptyState className="py-6" title={SETTINGS.fixedCost.empty} />
      ) : null}
      {items.length > 0 ? (
        <ul ref={listRef} aria-label={SETTINGS.fixedCost.list} className="flex flex-col">
          {items.map((cost, index) =>
            editing?.kind === "edit" && editing.id === cost.id ? (
              <li key={cost.id} data-row-id={cost.id} data-row-index={index} className="py-1">
                <FixedCostForm
                  cost={cost}
                  pending={updateCost.isPending}
                  onSave={(input, onError) => saveEdit(cost, input, onError)}
                  onCancel={() => closeForm({ kind: "edit", id: cost.id })}
                />
              </li>
            ) : (
              <li
                key={cost.id}
                data-row-id={cost.id}
                data-row-index={index}
                className="flex items-center gap-1 py-1 first:pt-0 last:pb-0"
              >
                <span className="min-w-0 flex-1 truncate text-body-strong text-text">
                  {cost.name}
                </span>
                <span className="num shrink-0 text-body text-text">{formatWon(cost.amount)}</span>
                <button
                  type="button"
                  data-action="edit"
                  aria-label={SETTINGS.fixedCost.edit(cost.name)}
                  onClick={() => openForm({ kind: "edit", id: cost.id })}
                  className={ICON_BUTTON}
                >
                  <Pencil className="size-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  data-action="delete"
                  aria-label={SETTINGS.fixedCost.delete(cost.name)}
                  onClick={() => setDeleting({ cost, index })}
                  className={ICON_BUTTON}
                >
                  <Trash2 className="size-5" aria-hidden="true" />
                </button>
              </li>
            ),
          )}
        </ul>
      ) : null}

      {editing?.kind === "add" ? (
        <FixedCostForm
          pending={addCost.isPending}
          onSave={saveNew}
          onCancel={() => closeForm({ kind: "add" })}
        />
      ) : (
        <Button
          ref={addButtonRef}
          variant="secondary"
          size="lg"
          onClick={() => openForm({ kind: "add" })}
        >
          <Plus className="size-5" aria-hidden="true" />
          {BTN.addFixedCost}
        </Button>
      )}

      <ConfirmDialog
        open={deleting !== null}
        {...(deleting
          ? CONFIRM.deleteFixedCost(deleting.cost.name)
          : { title: "", description: "" })}
        confirmLabel={BTN.delete}
        loading={deleteCost.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
