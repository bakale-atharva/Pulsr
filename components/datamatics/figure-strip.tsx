import { cn } from "@/lib/utils";

export type FigureFact = {
  label: string;
  value: string;
};

export function FigureStrip({
  facts,
  className,
}: {
  facts: FigureFact[];
  className?: string;
}) {
  return (
    <div className={cn("border-y border-rule", className)}>
      <dl className="grid grid-cols-2 @3xl/main:grid-cols-4">
        {facts.map((fact, index) => (
          <div
            key={`${fact.label}-${index}`}
            className={cn(
              "border-b border-rule px-3 py-4 odd:border-r @xl/main:px-6",
              "[&:nth-last-child(-n+2)]:border-b-0 @3xl/main:border-b-0 @3xl/main:border-r @3xl/main:last:border-r-0",
              facts.length % 2 === 1 && "last:border-b-0",
            )}
          >
            <dt className="signal-label">{fact.label}</dt>
            <dd className="data mt-3 text-[28px] leading-none tracking-[-0.02em]">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
