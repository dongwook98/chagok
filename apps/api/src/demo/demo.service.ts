import { randomBytes } from "node:crypto";

import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from "@nestjs/common";

import { DEMO_ACCOUNT_EMAIL } from "@chagok/contracts";

import { PrismaService } from "../prisma/prisma.service";
import { seedDemoAccount } from "../seed/demo-seed";
import { isDemoEnabled, isDemoResetDisabled, msUntilNextReset, RESET_MIN_GAP_MS } from "./demo";

/**
 * 둘러보기 계정의 데이터를 책임져요 (`DEMO_ENABLED=1`일 때만).
 * - 시작할 때 계정이 없으면 시드로 만들어요.
 * - 매일 04:30 KST에 데모 계정만 다시 만들어요 (시드는 "오늘" 기준 날짜라서 대시보드가 늘 최신이에요). 다른 계정은 건드리지 않아요.
 * 스케줄러는 프로세스 안의 `setTimeout`이에요 (`DEMO_RESET_DISABLED=1`이면 끄고, 시작 때 계정 보장만 해요).
 * 한 프로세스 안에서는 `running`으로 초기화와 보장이 겹치지 않게 순서를 맞춰요. **api를 여러 개 띄우면 프로세스끼리는
 * 조율하지 않아서** 한쪽이 초기화하는 순간 다른 쪽 요청이 계정을 못 찾거나 외래 키 오류를 받을 수 있어요 (데모 계정만
 * 지우고 다시 만드는 일이라 데이터가 망가지진 않고, 다시 시도하면 돼요). 지금 배포는 api 하나예요.
 */
@Injectable()
export class DemoService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(DemoService.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> | undefined;

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!isDemoEnabled()) return;
    try {
      await this.ensure();
    } catch (error) {
      // 시작을 막지 않아요. 첫 둘러보기 요청이 다시 시도해요
      this.logger.error(`데모 계정을 준비하지 못했어요: ${describe(error)}`);
    }
    this.scheduleNextReset();
  }

  onApplicationShutdown(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  /** 데모 계정과 매장이 없으면 만들어요. 동시에 불러도 한 번만 돌아요 */
  async ensure(): Promise<void> {
    // 초기화 중에는 계정이 잠깐 없어서, 끝날 때까지 기다린 뒤에 확인해요
    if (this.running) await this.running.catch(() => undefined);
    const user = await this.prisma.user.findUnique({
      where: { email: DEMO_ACCOUNT_EMAIL },
      select: { store: { select: { id: true } } },
    });
    if (user?.store) return;
    await this.reset();
  }

  /** 데모 계정만 지우고 시드로 다시 만들어요. 동시에 불러도 한 번만 돌아요 */
  reset(): Promise<void> {
    this.running ??= this.seed().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async seed(): Promise<void> {
    // 둘러보기는 `/auth/demo`로만 들어와요. 비밀번호로는 못 들어오게 아무도 모르는 값을 써요
    const { counts } = await seedDemoAccount(this.prisma, new Date(), {
      password: randomBytes(32).toString("hex"),
    });
    this.logger.log(
      `데모 계정을 초기화했어요 (${DEMO_ACCOUNT_EMAIL}: 매출 ${counts.sales}건, 지출 ${counts.expenses}건, 재고 ${counts.inventoryItems}품목)`,
    );
  }

  private scheduleNextReset(): void {
    if (isDemoResetDisabled()) return;
    this.timer = setTimeout(
      () => {
        void this.reset()
          .catch((error: unknown) =>
            this.logger.error(`데모 계정 초기화에 실패했어요: ${describe(error)}`),
          )
          .finally(() => this.scheduleNextReset());
      },
      msUntilNextReset(Date.now(), RESET_MIN_GAP_MS),
    );
    // 이 타이머 때문에 프로세스가 안 꺼지는 일이 없게 해요
    this.timer.unref();
  }
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
