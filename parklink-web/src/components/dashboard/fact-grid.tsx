import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface Fact {
  key: string;
  icon: ReactNode;
  label: string;
  value: ReactNode;
  /** Makes the row a link to where the fact can be acted on. */
  href?: string;
  /** Draws attention to the value (amber) when something needs doing. */
  highlight?: boolean;
}

interface FactGridProps {
  facts: Fact[];
  className?: string;
}

function FactRow({ fact }: { fact: Fact }) {
  return (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-base text-primary-text" aria-hidden="true">
        {fact.icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-text-dim">{fact.label}</span>
      <span className={cn("shrink-0 text-lg font-semibold tabular-nums", fact.highlight ? "text-amber-text" : "text-text")}>{fact.value}</span>
    </>
  );
}

/** Label / value pairs in two columns separated by hairlines, e.g. "Active stickers · 3". */
export function FactGrid({ facts, className }: FactGridProps) {
  return (
    <ul className={cn("grid grid-cols-1 gap-px bg-line sm:grid-cols-2", className)}>
      {facts.map((fact) => (
        <li key={fact.key} className="bg-card">
          {fact.href ? (
            <Link href={fact.href} className="flex items-center gap-3 px-5 py-4 transition-colors hover:bg-paper">
              <FactRow fact={fact} />
            </Link>
          ) : (
            <div className="flex items-center gap-3 px-5 py-4">
              <FactRow fact={fact} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
