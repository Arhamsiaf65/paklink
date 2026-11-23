import { CheckOutlined, ClockCircleOutlined, EnvironmentOutlined, RightOutlined } from "@ant-design/icons";
import { formatTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "./chat-types";

interface MessageBubbleProps {
  message: ChatMessage;
  /** Sent by the person looking at the screen. */
  mine: boolean;
  /** First of a run from the same sender: gets the rounded corner on the tail side. */
  startsRun: boolean;
  /** Last of a run: shows the time and the delivery ticks. */
  endsRun: boolean;
}

const mapsLink = (latitude: number, longitude: number) => `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

function DeliveryTicks({ status }: { status: NonNullable<ChatMessage["status"]> }) {
  if (status === "PENDING") return <ClockCircleOutlined aria-label="Sending" />;
  if (status === "SENT") return <CheckOutlined aria-label="Sent" />;
  if (status === "FAILED") return <span aria-label="Failed">!</span>;
  return (
    <span className={cn("flex -space-x-1.5", status === "READ" && "text-amber")} aria-label={status === "READ" ? "Read" : "Delivered"}>
      <CheckOutlined />
      <CheckOutlined />
    </span>
  );
}

/** One chat bubble: text, a photo, or a location card. */
export function MessageBubble({ message, mine, startsRun, endsRun }: MessageBubbleProps) {
  const isLocation = message.messageType === "LOCATION" && message.latitude !== undefined && message.longitude !== undefined;
  const isImage = message.messageType === "IMAGE" && !!message.mediaUrl;

  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start", startsRun ? "mt-3" : "mt-0.5")}>
      <div
        className={cn(
          "max-w-[82%] overflow-hidden text-[15px] leading-snug shadow-sm sm:max-w-[70%]",
          isImage ? "p-1" : "px-3.5 py-2",
          mine ? "bg-primary text-white" : "border border-line bg-card text-text",
          // Rounded on every corner except the tail corner of the first bubble in a run.
          "rounded-[20px]",
          startsRun && (mine ? "rounded-tr-md" : "rounded-tl-md"),
        )}
      >
        {isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={message.mediaUrl} alt="Shared photo" loading="lazy" className="block h-auto max-h-72 w-full rounded-2xl object-cover" />
        ) : isLocation ? (
          <a
            href={mapsLink(message.latitude!, message.longitude!)}
            target="_blank"
            rel="noopener noreferrer"
            className={cn("flex items-center gap-3 py-0.5 no-underline", mine ? "!text-white" : "!text-text")}
          >
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg", mine ? "bg-white/20" : "bg-primary-soft text-primary-text")}>
              <EnvironmentOutlined />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">Shared location</span>
              <span className={cn("block text-sm", mine ? "text-white/80" : "text-text-dim")}>Open in Maps</span>
            </span>
            <RightOutlined className="text-xs opacity-70" />
          </a>
        ) : (
          <p className="m-0 whitespace-pre-wrap break-words">{message.content}</p>
        )}

        {endsRun && (
          <div className={cn("mt-0.5 flex items-center justify-end gap-1 text-[11px] tabular-nums", mine ? "text-white/75" : "text-text-dim", isImage && "px-2 pb-1")}>
            <span>{formatTime(message.createdAt)}</span>
            {mine && message.status && <DeliveryTicks status={message.status} />}
          </div>
        )}
      </div>
    </div>
  );
}
