import type { ReactNode } from "react";

import { LIGHT_TOKENS, type TokenName } from "@/shared/config";
import { contrastRatio } from "@/shared/lib";
import {
  Amount,
  AsyncBoundary,
  Button,
  type ButtonSize,
  type ButtonVariant,
  Card,
  EmptyState,
  LoadingState,
} from "@/shared/ui";

import { ApiHealthCard } from "./ApiHealthCard";

const SWATCHES = (Object.keys(LIGHT_TOKENS) as TokenName[]).map((name) => ({
  name,
  hex: LIGHT_TOKENS[name],
  vsSurface: contrastRatio(LIGHT_TOKENS[name], LIGHT_TOKENS.surface),
}));

const TYPE_SCALE = [
  { cls: "text-display", name: "display 40/48" },
  { cls: "text-display-sm", name: "display-sm 32/40" },
  { cls: "text-title-1", name: "title-1 28/36" },
  { cls: "text-title-2", name: "title-2 22/30" },
  { cls: "text-title-3", name: "title-3 18/26" },
  { cls: "text-body", name: "body 16/24" },
  { cls: "text-body-strong", name: "body-strong 16/24" },
  { cls: "text-label", name: "label 14/20" },
  { cls: "text-caption", name: "caption 13/18" },
  { cls: "text-micro", name: "micro 12/16" },
] as const;

const VARIANTS: ButtonVariant[] = ["primary", "secondary", "ghost", "danger"];
const SIZES: ButtonSize[] = ["lg", "md", "sm"];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-title-3">{title}</h2>
      {children}
    </section>
  );
}

export function DesignShowcase() {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-10 px-4 py-8 md:px-8">
      <h1 className="text-title-1">차곡 디자인 시스템</h1>

      <Section title="API 연결 (서버 prefetch)">
        <AsyncBoundary errorTitle="목업 API에 연결하지 못했어요">
          <ApiHealthCard />
        </AsyncBoundary>
      </Section>

      <Section title="색 (라이트)">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {SWATCHES.map((s) => (
            <Card key={s.name} className="flex flex-col gap-2 p-3 md:p-3">
              <div
                className="h-12 rounded-control border border-border"
                style={{ backgroundColor: s.hex }}
              />
              <p className="text-label">{s.name}</p>
              <p className="num text-caption text-text-sub">
                {s.hex} · {s.vsSurface.toFixed(2)}:1
              </p>
            </Card>
          ))}
        </div>
        <p className="text-caption text-text-sub">대비 비율은 surface(흰색) 기준이에요.</p>
      </Section>

      <Section title="타이포">
        <Card className="flex flex-col gap-3">
          {TYPE_SCALE.map((t) => (
            <div
              key={t.cls}
              className="flex flex-col gap-0.5 md:flex-row md:items-baseline md:gap-4"
            >
              <span className="w-40 shrink-0 text-caption text-text-sub">{t.name}</span>
              <span className={t.cls}>오늘 매출 482,000원</span>
            </div>
          ))}
        </Card>
      </Section>

      <Section title="Radius">
        <div className="flex flex-wrap gap-3">
          {[
            ["card 20", "rounded-card"],
            ["control 14", "rounded-control"],
            ["sheet 24", "rounded-t-sheet"],
            ["pill", "rounded-full"],
          ].map(([label, cls]) => (
            <div
              key={label}
              className={`flex h-20 w-28 items-center justify-center bg-surface text-caption ${cls}`}
            >
              {label}
            </div>
          ))}
        </div>
      </Section>

      <Section title="버튼">
        <Card className="flex flex-col gap-4">
          {VARIANTS.map((v) => (
            <div key={v} className="flex flex-wrap items-center gap-3">
              <span className="w-20 text-caption text-text-sub">{v}</span>
              {SIZES.map((s) => (
                <Button key={s} variant={v} size={s}>
                  {s} 버튼
                </Button>
              ))}
              <Button variant={v} disabled>
                비활성
              </Button>
              <Button variant={v} loading>
                저장 중
              </Button>
            </div>
          ))}
        </Card>
      </Section>

      <Section title="카드와 금액">
        <div className="grid gap-4 md:grid-cols-2">
          <Card as="section">
            <p className="text-label text-text-sub">오늘 매출</p>
            <p className="mt-1">
              <Amount value={482000} className="text-display-sm md:text-display" />
            </p>
            <p className="mt-2 text-label text-primary">
              어제보다 <Amount value={52000} /> 더 벌었어요
            </p>
          </Card>
          <Card className="flex flex-col gap-2">
            <p className="text-label text-text-sub">Amount tone</p>
            <Amount value={482000} className="text-title-2" />
            <Amount value={482000} tone="income" signed className="text-title-2" />
            <Amount value={-12000} tone="expense" className="text-title-2" />
            <Amount value={3000} tone="sub" className="text-title-2" />
          </Card>
        </div>
      </Section>

      <Section title="빈 상태 / 로딩">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <EmptyState
              title="아직 기록이 없어요"
              description="오늘 첫 매출을 입력해 보세요"
              action={<Button size="md">매출 입력하기</Button>}
            />
          </Card>
          <Card>
            <LoadingState />
          </Card>
        </div>
      </Section>
    </main>
  );
}
