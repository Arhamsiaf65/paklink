import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Card } from "antd";
import { RightOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";
import { toneClass, type Tone } from "./tone";

export interface PanelLink {
  label: string;
  href: string;
}

interface PanelProps {
  title: string;
  icon?: ReactNode;
  tone?: Tone;
  action?: PanelLink;
  /** Anything else for the header's right side (a refresh button); shown instead of `action`. */
  headerExtra?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Padding of the body; use 0 for edge-to-edge lists and tables. */
  bodyPadding?: number;
}

/** A titled dashboard card, optionally with a "View all"-style link in its header. */
export function Panel({ title, icon, tone = "primary", action, headerExtra, children, className, bodyPadding = 24 }: PanelProps) {
  // Names the section after its heading, so assistive tech can jump between panels.
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={cn(toneClass(tone), className)}>
      <Card
        title={
          <h2 id={headingId} className="flex items-center gap-2.5 text-base font-semibold text-text">
            {icon && (
              <span className="tone-tile flex h-8 w-8 items-center justify-center rounded-md text-base" aria-hidden="true">
                {icon}
              </span>
            )}
            {title}
          </h2>
        }
        extra={headerExtra ?? (action && <PanelActionLink {...action} />)}
        styles={{ body: { padding: bodyPadding } }}
      >
        {children}
      </Card>
    </section>
  );
}

export function PanelActionLink({ label, href }: PanelLink) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-sm font-medium !text-primary-text hover:underline underline-offset-4">
      {label} <RightOutlined className="text-xs" aria-hidden="true" />
    </Link>
  );
}
