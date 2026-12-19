"use client";

import { QueryErrorResetBoundary } from "@tanstack/react-query";
import { type ReactNode, Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

import { ApiError } from "../api";
import { ERR } from "../config";
import { ErrorState } from "./ErrorState";
import { LoadingState } from "./LoadingState";

type AsyncBoundaryProps = {
  children: ReactNode;
  loading?: ReactNode;
  errorTitle?: string;
  /** 바뀌면 오류 화면을 풀고 다시 그려요 (필터가 바뀌었을 때 "다시 시도" 없이 새 조건으로) */
  resetKeys?: unknown[];
};

/**
 * `useSuspenseQuery`를 쓰는 영역의 로딩·오류 경계예요 (Suspense + ErrorBoundary + QueryErrorResetBoundary).
 * 오류 화면의 "다시 시도"는 경계를 리셋하고 실패한 쿼리를 다시 불러와요.
 */
export function AsyncBoundary({
  children,
  loading = <LoadingState />,
  errorTitle = "불러오지 못했어요",
  resetKeys,
}: AsyncBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          resetKeys={resetKeys}
          fallbackRender={({ error, resetErrorBoundary }) => (
            <ErrorState
              title={errorTitle}
              description={
                error instanceof ApiError && error.code === "NETWORK" ? ERR.NETWORK : ERR.INTERNAL
              }
              onRetry={resetErrorBoundary}
            />
          )}
        >
          <Suspense fallback={loading}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}
