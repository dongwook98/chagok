"use client";

import { useQuery } from "@tanstack/react-query";

import { getErrorMessage } from "@/shared/api";
import { SETTINGS } from "@/shared/config";
import { Button, Card, ErrorState, LoadingState } from "@/shared/ui";

import { authQueries } from "../api/auth.queries";
import { useLogout } from "../api/use-logout";

/** 3 계정 카드 (SETTINGS 2·5): 이메일과 로그아웃. 로그아웃은 위험 동작이 아니라서 `secondary`예요 */
export function AccountCard() {
  const me = useQuery(authQueries.me());
  const logout = useLogout();
  return (
    <Card as="section" aria-labelledby="settings-account-title" className="flex flex-col gap-4">
      <h2 id="settings-account-title" className="text-title-3 text-text">
        {SETTINGS.cards.account}
      </h2>
      {me.isPending ? (
        <LoadingState className="py-6" />
      ) : me.isError ? (
        <ErrorState
          className="py-6"
          title={SETTINGS.loadError}
          description={getErrorMessage(me.error)}
          onRetry={() => void me.refetch()}
        />
      ) : (
        <p className="text-label break-all text-text-sub">{me.data.user.email}</p>
      )}
      <Button variant="secondary" loading={logout.isPending} onClick={() => logout.mutate()}>
        {SETTINGS.logout}
      </Button>
    </Card>
  );
}
