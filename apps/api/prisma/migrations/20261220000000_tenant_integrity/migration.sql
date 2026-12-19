-- DropForeignKey
ALTER TABLE "Expense" DROP CONSTRAINT "Expense_categoryId_fkey";

-- CreateIndex
CREATE UNIQUE INDEX "ExpenseCategory_id_storeId_key" ON "ExpenseCategory"("id", "storeId");

-- AddForeignKey: 지출은 같은 매장의 카테고리만 참조해요 (테넌트 무결성)
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_categoryId_storeId_fkey" FOREIGN KEY ("categoryId", "storeId") REFERENCES "ExpenseCategory"("id", "storeId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 보관되지 않은 카테고리의 이름은 매장 안에서 유일해요 (보관된 것은 같은 이름이 있어도 돼요).
-- Prisma 스키마로는 표현할 수 없는 부분 유니크 인덱스라 직접 적어요.
CREATE UNIQUE INDEX "ExpenseCategory_storeId_name_active_key" ON "ExpenseCategory"("storeId", "name") WHERE "archivedAt" IS NULL;
