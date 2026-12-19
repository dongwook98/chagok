"use client";

import { useQuery } from "@tanstack/react-query";

import { storeQueries } from "@/domains/store";

/** 데스크탑 헤더 왼쪽의 매장 이름. 설정에서 저장하면 `['store']`가 바뀌어서 바로 따라와요 (FR-SET-01) */
export function ShellStoreName({ className }: { className?: string }) {
  const store = useQuery(storeQueries.detail());
  return <span className={className}>{store.data?.name}</span>;
}
