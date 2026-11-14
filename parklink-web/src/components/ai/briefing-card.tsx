"use client";

import { Button, Skeleton, Tag, Tooltip } from "antd";
import { BulbOutlined, ReloadOutlined } from "@ant-design/icons";
import { Panel } from "@/components/dashboard";
import { useEventBriefing } from "@/hooks/use-event-briefing";
import { useTypewriter } from "@/hooks/use-typewriter";

/** The briefing's words, typed out as if being written; a refresh types the new text again. */
function BriefingText({ headline, points }: { headline: string; points: string[] }) {
  const full = [headline, ...points.map((point) => `• ${point}`)].join("\n");
  const { shown, isTyping } = useTypewriter(full);
  const [firstLine = "", ...rest] = shown.split("\n");
  return (
    <div className="space-y-2" aria-live="polite">
      <p className="text-lg font-semibold leading-snug text-text">{firstLine}</p>
      {rest.length > 0 && <p className="whitespace-pre-line leading-relaxed text-text">{rest.join("\n")}</p>}
      {isTyping && <span className="inline-block h-4 w-0.5 animate-pulse bg-text" aria-hidden="true" />}
    </div>
  );
}

/** A plain-language summary of the event at the top of the overview, written by the AI (or templates when it is offline). */
export function BriefingCard({ eventId }: { eventId: string }) {
  const { data, isLoading, isError, refresh, isRefreshing } = useEventBriefing(eventId);

  return (
    <Panel
      title="AI briefing"
      icon={<BulbOutlined />}
      tone="amber"
      headerExtra={
        <Tooltip title="Write a fresh briefing">
          <Button aria-label="Refresh the briefing" icon={<ReloadOutlined />} loading={isRefreshing} onClick={refresh} />
        </Tooltip>
      }
    >
      {isLoading || isRefreshing ? (
        <Skeleton active paragraph={{ rows: 3 }} title={false} />
      ) : isError || !data ? (
        <p className="text-text-dim">The briefing is not available right now. The numbers below are still live.</p>
      ) : (
        <>
          <BriefingText headline={data.headline} points={data.points} />
          {data.source === "FALLBACK" && (
            <Tag className="!mt-3">Offline mode: summary written from templates</Tag>
          )}
        </>
      )}
    </Panel>
  );
}
