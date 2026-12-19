import { Injectable } from "@nestjs/common";

import type { ActivitiesQuery, ActivityPage } from "@chagok/contracts";

import { PrismaService } from "../prisma/prisma.service";
import { decodeCursor, encodeCursor } from "./activities.cursor";
import { ACTIVITY_ORDER, ACTIVITY_SELECT, toActivity } from "./activity.mapper";

@Injectable()
export class ActivitiesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 최신순 한 페이지. `(createdAt desc, id desc)`가 전체 순서라서 같은 시각의 기록이 많아도
   * 중복·누락 없이 이어져요. 커서는 마지막 기록의 위치이고, 한 건 더 읽어서 다음 페이지 유무를 알아요.
   */
  async list(storeId: string, { limit, cursor }: ActivitiesQuery): Promise<ActivityPage> {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const rows = await this.prisma.activity.findMany({
      where: {
        storeId,
        ...(after && {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        }),
      },
      orderBy: [...ACTIVITY_ORDER],
      take: limit + 1,
      select: ACTIVITY_SELECT,
    });

    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map(toActivity),
      nextCursor: rows.length > limit && last ? encodeCursor(last) : null,
    };
  }
}
