import type { Prisma } from "../generated/prisma/client";

/**
 * 같은 매장의 쓰기를 한 줄로 세워요 (Store 행 `FOR UPDATE`). 트랜잭션 맨 앞에서 불러요.
 * "읽고 확인한 뒤 쓰는" 규칙(마감일 DAY_CLOSED, 금액 0 금지, 카테고리 중복·마지막 보관,
 * 보관된 카테고리로 지출 금지)이 동시 요청에서 서로의 변경을 못 보고 깨지지 않게 해요.
 * 마감·다시 열기도 같은 잠금을 잡아야 마감과 매출·지출 변경이 엇갈리지 않아요.
 */
export async function lockStore(tx: Prisma.TransactionClient, storeId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Store" WHERE id = ${storeId} FOR UPDATE`;
}
