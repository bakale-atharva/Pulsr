import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export type PageHeaderTab = {
  href: string;
  label: string;
  active?: boolean;
};

type PageHeaderProps = {
  title: string;
  keyValue?: string;
  meta?: ReactNode;
  breadcrumb?: { href: string; label: string };
  actions?: ReactNode;
  signal?: ReactNode;
  tabs?: PageHeaderTab[];
};

export function PageHeader({
  title,
  keyValue,
  meta,
  breadcrumb,
  actions,
  signal,
  tabs,
}: PageHeaderProps) {
  return (
    <header className="pt-6 @3xl/main:pt-8">
      <div className="px-3 @3xl/main:px-6">
        {breadcrumb && (
          <Link
            href={breadcrumb.href}
            className="signal-label mb-4 inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {breadcrumb.label}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex min-w-0 items-end gap-4">
            <h1 className="min-w-0 truncate text-[36px] leading-[0.95] font-semibold tracking-[-0.04em] @md/main:text-[44px] @3xl/main:text-[64px]">
              {title}
            </h1>
            {keyValue && (
              <span className="inverted data mb-1.5 inline-flex h-6 items-center px-2 text-[12px] font-medium">
                {keyValue}
              </span>
            )}
          </div>
          {(meta || actions) && (
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {meta && (
                <div className="data text-[11px] leading-5 tracking-[0.14em] text-muted-foreground uppercase @3xl/main:text-right">
                  {meta}
                </div>
              )}
              {actions}
            </div>
          )}
        </div>
      </div>
      {signal && <div className="mt-6">{signal}</div>}
      {tabs && tabs.length > 0 && (
        <nav className="mt-4 flex gap-6 overflow-x-auto border-b border-rule px-3 [scrollbar-width:none] @3xl/main:px-6">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={tab.active ? "page" : undefined}
              className={`-mb-px shrink-0 border-b py-3 text-[14px] ${
                tab.active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
