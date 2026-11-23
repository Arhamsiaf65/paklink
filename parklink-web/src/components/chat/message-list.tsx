import { type RefObject } from "react";
import { Button } from "antd";
import { PhoneOutlined, SafetyCertificateOutlined } from "@ant-design/icons";
import { dayKey, formatDayHeading, formatTime } from "@/lib/dates";
import { describeCallEvent, parseCallEvent } from "@/lib/call-events";
import { MessageBubble } from "./message-bubble";
import type { ChatMessage, ChatRole } from "./chat-types";

interface MessageListProps {
  messages: ChatMessage[];
  role: ChatRole;
  /** The owner may call back after a missed call, when the chat is still open and calls are on. */
  canCallBack: boolean;
  onCallBack: () => void;
  endRef: RefObject<HTMLDivElement>;
  children?: React.ReactNode;
}

/** Messages from one person within this long, on the same day, read as one run. */
const RUN_GAP_MS = 5 * 60 * 1000;

const sameRun = (previous: ChatMessage | undefined, current: ChatMessage) =>
  !!previous &&
  previous.messageType !== "SYSTEM" &&
  previous.senderRole === current.senderRole &&
  dayKey(previous.createdAt) === dayKey(current.createdAt) &&
  new Date(current.createdAt).getTime() - new Date(previous.createdAt).getTime() < RUN_GAP_MS;

const Pill = ({ children }: { children: React.ReactNode }) => (
  <div className="my-3 flex justify-center">
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft/70 px-3 py-1 text-xs font-medium text-text-dim">{children}</span>
  </div>
);

/** The conversation: day separators, runs of bubbles from the same person, and call events as centred pills. */
export function MessageList({ messages, role, canCallBack, onCallBack, endRef, children }: MessageListProps) {
  return (
    <div className="flex-1 overflow-y-auto overscroll-contain scroll-smooth bg-paper">
      <div className="mx-auto max-w-2xl px-3 pb-4 pt-3 sm:px-4">
        <Pill>
          <SafetyCertificateOutlined aria-hidden="true" /> Anonymous. Don&apos;t share personal information.
        </Pill>
        {children}

        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const next = messages[index + 1];
          const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
          const dayDivider = newDay ? <Pill key={`day-${message.id}`}>{formatDayHeading(message.createdAt)}</Pill> : null;

          if (message.messageType === "SYSTEM") {
            const callEvent = parseCallEvent(message.content);
            // Unknown system notes are skipped rather than shown as raw codes.
            if (!callEvent) return dayDivider;
            return (
              <div key={message.id || index}>
                {dayDivider}
                <div className="my-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-text-dim">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1">
                    <PhoneOutlined aria-hidden="true" />
                    {describeCallEvent(callEvent, message.senderRole === role)}
                    <span className="text-text-faint">· {formatTime(message.createdAt)}</span>
                  </span>
                  {callEvent.kind === "missed" && message.senderRole !== role && canCallBack && (
                    <Button type="link" size="small" onClick={onCallBack} className="!px-1">
                      Call back
                    </Button>
                  )}
                </div>
              </div>
            );
          }

          return (
            <div key={message.id || index}>
              {dayDivider}
              <MessageBubble message={message} mine={message.senderRole === role} startsRun={!sameRun(previous, message)} endsRun={!(next && next.messageType !== "SYSTEM" && sameRun(message, next))} />
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
    </div>
  );
}
