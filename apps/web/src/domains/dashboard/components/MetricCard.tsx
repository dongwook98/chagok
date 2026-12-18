import { cn } from "@/shared/lib";
import { Amount, type AmountTone, Card } from "@/shared/ui";

type MetricCardProps = {
  label: string;
  value: number;
  tone?: AmountTone;
  caption?: string;
  className?: string;
};

/** S2~S4: 라벨 + 금액(`title-2`, 360px 폭에서는 `title-3`) + 보조 문구. 금액이 줄바꿈되지 않아요 */
export function MetricCard({
  label,
  value,
  tone = "default",
  caption,
  className,
}: MetricCardProps) {
  return (
    <Card as="section" className={cn("p-4 md:p-5", className)}>
      <h2 className="text-label text-text-sub">{label}</h2>
      <Amount
        value={value}
        tone={tone}
        className="mt-1 block text-title-3 whitespace-nowrap xs:text-title-2"
      />
      {caption ? <p className="mt-1 text-caption text-text-sub">{caption}</p> : null}
    </Card>
  );
}
