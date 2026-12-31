-- CreateEnum
CREATE TYPE "TaxType" AS ENUM ('unknown', 'general', 'simplified', 'exempt');

-- AlterTable: 기존 매장은 과세 유형을 아직 모르는 상태(unknown)로 시작해요
ALTER TABLE "Store" ADD COLUMN "taxType" "TaxType" NOT NULL DEFAULT 'unknown';

-- AlterTable: 직접 만든 카테고리는 꺼진 채로 시작해요
ALTER TABLE "ExpenseCategory" ADD COLUMN "vatDeductible" BOOLEAN NOT NULL DEFAULT false;

-- 기본 카테고리의 기본값 (VAT-ESTIMATE 4절). 이름을 바꾼 기본 카테고리는 이름이 달라서 꺼진 채로 남아요.
-- 보관된 행도 켜요. 지난 지출이 계속 공제 대상으로 집계돼야 해요.
UPDATE "ExpenseCategory" SET "vatDeductible" = true
WHERE "isDefault" AND "name" IN ('재료비', '임대료', '공과금', '소모품');
