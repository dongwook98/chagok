"use client";

import { ArrowLeft, X } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
} from "react";
import { createPortal } from "react-dom";

import { BTN } from "../config";
import { cn } from "../lib";

export type ModalVariant = "sheet" | "dialog";

export type ModalPanelProps = {
  open: boolean;
  /** 닫기 요청 (X·딤 클릭·Esc). 부모가 닫을지(입력값이 있으면 확인 먼저) 정해요 */
  onClose: () => void;
  /** 제목. `aria-labelledby`로 연결돼요 */
  title: string;
  /** 있으면 제목 왼쪽에 "이전" 버튼이 생겨요 (다단계 시트) */
  onBack?: () => void;
  /** 하단 고정 영역 (저장 버튼 등). 본문이 길어도 항상 보여요 */
  footer?: ReactNode;
  /**
   * `scroll`: 본문에 패딩을 주고 넘치면 본문만 스크롤해요 (기본).
   * `fill`: 패딩·스크롤을 주지 않고 자식이 높이를 채워요 — 키패드·저장 버튼을 하단에 고정하는 폼용
   * (자식 루트는 `flex min-h-0 flex-1 flex-col`).
   */
  body?: "scroll" | "fill";
  role?: "dialog" | "alertdialog";
  /** 열릴 때 포커스를 받을 요소. 없으면 본문의 첫 입력 요소 */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** 딤 클릭으로 닫기 (기본 true) */
  closeOnBackdrop?: boolean;
  /** 닫기(X) 버튼 숨김. 확인 다이얼로그처럼 버튼이 따로 있을 때 */
  hideCloseButton?: boolean;
  variant: ModalVariant;
  children: ReactNode;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute("hidden") && el.getAttribute("aria-hidden") !== "true",
  );
}

/** 겹쳐 열린 모달의 순서. Esc는 맨 위 모달만 처리해요 (확인 다이얼로그에서 Esc → 다이얼로그만 닫혀요) */
const modalStack: symbol[] = [];
let scrollLocks = 0;

/**
 * `BottomSheet`·`Dialog`가 같이 쓰는 본체 (공개 API 아님, 둘을 통해 써요).
 * 접근성: `role="dialog"` `aria-modal` + 제목 연결, 포커스 트랩, Esc, 닫으면 연 요소로 포커스 복귀, 배경 스크롤 잠금.
 * `prefers-reduced-motion`이면 전역 CSS가 모션을 꺼요.
 */
export function ModalPanel({
  open,
  onClose,
  title,
  onBack,
  footer,
  body = "scroll",
  role = "dialog",
  initialFocusRef,
  closeOnBackdrop = true,
  hideCloseButton = false,
  variant,
  children,
}: ModalPanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // 최신 콜백을 effect 재실행 없이 쓰려고 ref에 담아요
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const id = Symbol("modal");
    modalStack.push(id);
    scrollLocks += 1;
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    const target =
      initialFocusRef?.current ??
      (bodyRef.current ? focusableIn(bodyRef.current)[0] : undefined) ??
      (panel ? focusableIn(panel)[0] : undefined) ??
      panel;
    target?.focus();

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape" || modalStack[modalStack.length - 1] !== id) return;
      event.preventDefault();
      onCloseRef.current();
    }
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      modalStack.splice(modalStack.indexOf(id), 1);
      scrollLocks -= 1;
      if (scrollLocks === 0) document.body.style.overflow = "";
      // 연 요소가 아직 화면에 있으면 포커스를 돌려줘요
      if (returnTo?.isConnected) returnTo.focus();
    };
    // 열릴 때 한 번만: initialFocusRef는 ref 객체라 바뀌어도 다시 실행할 필요가 없어요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  function handleTab(event: KeyboardEvent<HTMLDivElement>) {
    const panel = panelRef.current;
    // 이 패널 밖에서 시작한 이벤트(React 트리상 자식인 다른 모달)는 건드리지 않아요
    if (
      event.key !== "Tab" ||
      !panel ||
      !(event.target instanceof Node) ||
      !panel.contains(event.target)
    )
      return;
    const items = focusableIn(panel);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const isSheet = variant === "sheet";
  return createPortal(
    <div className="fixed inset-0 z-40">
      <div
        aria-hidden="true"
        className="motion-fade-in absolute inset-0 bg-text/40"
        onClick={closeOnBackdrop ? onClose : undefined}
      />
      <div
        className={cn(
          "pointer-events-none relative flex h-full justify-center",
          isSheet ? "items-end pt-4" : "items-center p-4",
        )}
      >
        <div
          ref={panelRef}
          role={role}
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={handleTab}
          className={cn(
            "pointer-events-auto flex max-h-full w-full flex-col bg-surface shadow-overlay outline-none",
            isSheet
              ? "motion-sheet-in max-w-lg rounded-t-sheet pb-safe"
              : "motion-dialog-in max-w-120 rounded-sheet",
          )}
        >
          {isSheet ? (
            <div
              aria-hidden="true"
              className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border"
            />
          ) : null}
          <div className="flex shrink-0 items-center gap-1 px-3 py-2 pl-5">
            {onBack ? (
              <button
                type="button"
                aria-label={BTN.back}
                onClick={onBack}
                className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-control text-text-sub hover:bg-surface-sunken"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </button>
            ) : null}
            <h2 id={titleId} className="min-w-0 flex-1 text-title-3 text-text">
              {title}
            </h2>
            {hideCloseButton ? null : (
              <button
                type="button"
                aria-label={BTN.close}
                onClick={onClose}
                className="flex size-11 shrink-0 items-center justify-center rounded-control text-text-sub hover:bg-surface-sunken"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            )}
          </div>
          <div
            ref={bodyRef}
            className={cn(
              "min-h-0 flex-1",
              body === "scroll" ? "overflow-y-auto px-5 pb-4" : "flex flex-col",
            )}
          >
            {children}
          </div>
          {footer ? <div className="shrink-0 px-5 pt-2 pb-5">{footer}</div> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
