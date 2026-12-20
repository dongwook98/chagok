import { Injectable } from "@nestjs/common";

import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEMO_ACCOUNT_EMAIL,
  type LoginInput,
  type Session,
  SessionSchema,
  type SignupInput,
} from "@chagok/contracts";
import { ERROR_MESSAGES } from "@chagok/domain";

import { isDemoAccount } from "../demo/demo";
import { DemoService } from "../demo/demo.service";
import { PrismaService } from "../prisma/prisma.service";
import { DomainError } from "../shared/domain-error";
import { hashPassword, verifyDummyPassword, verifyPassword } from "./password";
import { hashSessionToken, newSessionToken, SESSION_MAX_AGE_MS } from "./session";

/**
 * 같은 이메일로 동시에 가입하면 사전 조회를 지나쳐도 DB 유니크가 막아요 (Prisma P2002).
 * 다른 유니크 충돌(세션·카테고리 등)은 이메일 중복으로 숨기지 않고 그대로 던져요.
 * driver adapter마다 meta 모양이 달라서 meta 안에 email 컬럼이 언급됐는지로 판단해요.
 */
function isEmailUniqueViolation(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, meta } = error as { code?: unknown; meta?: unknown };
  return code === "P2002" && JSON.stringify(meta ?? null).includes("email");
}

function emailTaken(): DomainError {
  return new DomainError("CONFLICT", ERROR_MESSAGES.CONFLICT_EMAIL, [
    { path: ["email"], message: ERROR_MESSAGES.CONFLICT_EMAIL },
  ]);
}

/** 외래 키 위반(Prisma P2003): 세션을 만드는 사이 데모 계정이 초기화로 지워졌어요 */
function isForeignKeyViolation(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2003"
  );
}

type SessionRecord = {
  id: string;
  email: string;
  store: { id: string; name: string; businessType: Session["store"]["businessType"] };
};

function toSession(record: SessionRecord): Session {
  return SessionSchema.parse({
    user: { id: record.id, email: record.email },
    store: record.store,
    isDemo: isDemoAccount(record.email),
  });
}

/** 가입·로그인·로그아웃·세션 조회. 반환하는 `token`은 쿠키에만 담고 DB에는 해시만 저장해요 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly demo: DemoService,
  ) {}

  async signup(input: SignupInput): Promise<{ session: Session; token: string }> {
    const email = input.email.toLowerCase();
    // 둘러보기 계정은 가입으로 만들 수 없어요 (켜짐 여부와 상관없이). 시드·`DemoService`만 만들어요
    if (email === DEMO_ACCOUNT_EMAIL) throw emailTaken();
    const passwordHash = await hashPassword(input.password);
    const token = newSessionToken();
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email,
            passwordHash,
            store: {
              create: {
                name: input.storeName,
                businessType: input.businessType,
                expenseCategories: {
                  create: DEFAULT_EXPENSE_CATEGORIES.map((name, index) => ({
                    name,
                    sortOrder: index,
                    isDefault: true,
                  })),
                },
              },
            },
          },
          select: {
            id: true,
            email: true,
            store: { select: { id: true, name: true, businessType: true } },
          },
        });
        await tx.session.create({
          data: {
            id: hashSessionToken(token),
            userId: created.id,
            expiresAt: new Date(Date.now() + SESSION_MAX_AGE_MS),
          },
        });
        return created;
      });
      if (!user.store) throw new Error("가입 직후 매장이 없어요");
      return { session: toSession({ ...user, store: user.store }), token };
    } catch (error) {
      if (isEmailUniqueViolation(error)) throw emailTaken();
      throw error;
    }
  }

  async login(input: LoginInput): Promise<{ session: Session; token: string }> {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        store: { select: { id: true, name: true, businessType: true } },
      },
    });
    // 이메일이 없을 때도 해시 비교를 한 번 해서 두 실패의 응답 시간이 비슷하게 해요
    if (!user?.store) {
      await verifyDummyPassword(input.password);
      throw new DomainError("UNAUTHORIZED", ERROR_MESSAGES.LOGIN_FAILED);
    }
    if (!(await verifyPassword(input.password, user.passwordHash))) {
      throw new DomainError("UNAUTHORIZED", ERROR_MESSAGES.LOGIN_FAILED);
    }
    return this.startSession({ ...user, store: user.store });
  }

  /**
   * 둘러보기: 비밀번호 없이 데모 계정의 세션을 만들어요. 호출하는 쪽이 `DEMO_ENABLED`를 먼저 확인해요.
   * 계정이 없으면(첫 요청·초기화 직후) 시드로 만들고 들어가요.
   */
  async demoLogin(): Promise<{ session: Session; token: string }> {
    try {
      return await this.demoLoginOnce();
    } catch (error) {
      // 매일 초기화가 겹쳐 계정이 지워졌으면 한 번만 다시 해요 (다시 만들어진 계정으로 들어가요)
      if (!isForeignKeyViolation(error)) throw error;
      return this.demoLoginOnce();
    }
  }

  private async demoLoginOnce(): Promise<{ session: Session; token: string }> {
    await this.demo.ensure();
    const user = await this.prisma.user.findUnique({
      where: { email: DEMO_ACCOUNT_EMAIL },
      select: {
        id: true,
        email: true,
        store: { select: { id: true, name: true, businessType: true } },
      },
    });
    if (!user?.store) throw new Error("데모 계정을 찾지 못했어요");
    return this.startSession({ ...user, store: user.store });
  }

  private async startSession(
    user: SessionRecord & { store: SessionRecord["store"] },
  ): Promise<{ session: Session; token: string }> {
    const token = newSessionToken();
    await this.prisma.session.create({
      data: {
        id: hashSessionToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + SESSION_MAX_AGE_MS),
      },
    });
    return { session: toSession(user), token };
  }

  /** 세션이 없거나 이미 만료돼도 조용히 지나가요 */
  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.prisma.session.deleteMany({ where: { id: hashSessionToken(token) } });
  }

  async me(userId: string): Promise<Session> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        store: { select: { id: true, name: true, businessType: true } },
      },
    });
    if (!user?.store) throw new DomainError("UNAUTHORIZED");
    return toSession({ ...user, store: user.store });
  }
}
