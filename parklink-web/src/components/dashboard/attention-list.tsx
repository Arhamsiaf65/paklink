import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "antd";
import { CheckCircleOutlined, RightOutlined, WarningOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";
import { toneClass, type Tone } from "./tone";

export interface AttentionItem {
  id: string;
  icon: ReactNode;
  tone: Tone;
  title: string;
  description: string;
  href: string;
}

interface AttentionListProps {
  items: AttentionItem[];
  allClearText: string;
  className?: string;
}

/** Things that need someone to act, each linking to where it can be done. */
export function AttentionList({ items, allClearText, className }: AttentionListProps) {
  return (
    <Card className={className} styles={{ body: { padding: 20 } }}>
      <h2 className="tone-amber flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-text-dim mb-4">
        <WarningOutlined className="tone-text text-sm" aria-hidden="true" /> Requires attention
      </h2>
      {items.length === 0 ? (
        <p className="tone-green flex items-center gap-2 text-text-dim">
          <CheckCircleOutlined className="tone-text text-lg" aria-hidden="true" /> {allClearText}
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map(({ id, icon, tone, title, description, href }) => (
            <li key={id}>
              <Link
                href={href}
                className={cn("flex items-center gap-3 p-3 rounded-md border border-line hover:bg-paper transition-colors", toneClass(tone))}
              >
                <span className="tone-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg" aria-hidden="true">
                  {icon}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-medium text-text truncate">{title}</span>
                  <span className="block text-sm text-text-dim truncate">{description}</span>
                </span>
                <RightOutlined className="text-xs text-text-faint shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
