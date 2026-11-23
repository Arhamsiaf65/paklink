"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Drawer, Input, Spin, Tag, Tooltip } from "antd";
import {
  AudioMutedOutlined,
  AudioOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  DeleteOutlined,
  LoadingOutlined,
  RobotOutlined,
  SendOutlined,
  SoundOutlined,
  StopOutlined,
} from "@ant-design/icons";
import { CopilotBlockView } from "@/components/ai/copilot-blocks";
import { useCopilotChat, type ChatMessage, type ToolChip } from "@/hooks/use-copilot-chat";
import { useSpeechInput, useSpeechOutput } from "@/hooks/use-speech";
import { cn } from "@/lib/utils";

const SUGGESTIONS = ["Who is blocking an exit?", "Summarise the last hour", "How full is the parking?", "When was the gate busiest?", "Which cars haven't arrived yet?"] as const;

function ToolChipView({ chip }: { chip: ToolChip }) {
  const finished = chip.status !== "running";
  const icon =
    chip.status === "running" ? (
      <LoadingOutlined />
    ) : chip.status === "done" ? (
      <CheckCircleFilled className="text-green-text" />
    ) : (
      <CloseCircleFilled className="text-red-text" />
    );
  const note = chip.status === "denied" ? " (no access)" : chip.status === "failed" ? " (failed)" : "";
  return (
    <Tag icon={icon} className={cn("!m-0 !rounded-full", finished ? "!bg-paper-dim" : "animate-pulse")}>
      {chip.label}
      {finished ? note : "..."}
    </Tag>
  );
}

interface AssistantBubbleProps {
  message: ChatMessage;
  canSpeak: boolean;
  onSpeak: (text: string) => void;
}

function AssistantBubble({ message, canSpeak, onSpeak }: AssistantBubbleProps) {
  const waiting = message.status === "streaming" && !message.text && message.blocks.length === 0;
  return (
    <div className="space-y-2">
      {message.tools.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="What the Copilot is checking">
          {message.tools.map((chip) => (
            <ToolChipView key={chip.id} chip={chip} />
          ))}
        </div>
      )}
      {message.blocks.map((block, index) => (
        <CopilotBlockView key={index} block={block} />
      ))}
      {waiting && (
        <div className="flex items-center gap-2 text-text-dim" role="status">
          <Spin size="small" /> Thinking...
        </div>
      )}
      {message.text && (
        <div className="rounded-lg bg-paper-dim px-3 py-2 text-text">
          <p className="whitespace-pre-wrap leading-relaxed">{message.text}</p>
          {message.status === "done" && (
            <div className="mt-1 flex items-center gap-2">
              {message.mode === "offline" && <Tag className="!m-0">Offline mode</Tag>}
              {canSpeak && (
                <Tooltip title="Read aloud">
                  <Button type="text" size="small" aria-label="Read the answer aloud" icon={<SoundOutlined />} onClick={() => onSpeak(message.text)} />
                </Tooltip>
              )}
            </div>
          )}
        </div>
      )}
      {message.status === "error" && <p className="text-red-text">{message.error}</p>}
    </div>
  );
}

/** The organiser's floating assistant for one event: ask in plain words, watch it check the data, get cards and charts back. */
export function CopilotPanel({ eventId }: { eventId: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { messages, isStreaming, send, stop, reset } = useCopilotChat(eventId);
  const endRef = useRef<HTMLDivElement>(null);
  const speechOut = useSpeechOutput();
  const speechIn = useSpeechInput((text) => setDraft(text));
  const offline = messages.some((message) => message.mode === "offline");

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const ask = (question: string) => {
    setDraft("");
    void send(question);
  };

  return (
    <>
      <Tooltip title="Ask PakLink Copilot" placement="left">
        <Button
          type="primary"
          shape="circle"
          size="large"
          aria-label="Ask PakLink Copilot"
          icon={<RobotOutlined />}
          onClick={() => setOpen(true)}
          className="!fixed !bottom-[calc(var(--tabbar-height)+env(safe-area-inset-bottom)+16px)] lg:!bottom-6 !right-4 lg:!right-6 !z-20 !h-14 !w-14 !text-2xl shadow-lg"
        />
      </Tooltip>

      <Drawer
        title={
          <span className="flex items-center gap-2">
            <RobotOutlined /> PakLink Copilot {offline && <Tag className="!m-0">Offline mode</Tag>}
          </span>
        }
        open={open}
        onClose={() => setOpen(false)}
        size="min(460px, 100vw)"
        extra={
          messages.length > 0 && (
            <Tooltip title="Start a new conversation">
              <Button type="text" aria-label="Start a new conversation" icon={<DeleteOutlined />} onClick={reset} />
            </Tooltip>
          )
        }
        styles={{ body: { display: "flex", flexDirection: "column", padding: 0 } }}
      >
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div>
              <p className="mb-3 text-text-dim">Ask about this event: gate activity, incidents, parking and cars. I can only read, never change anything.</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <Button key={suggestion} shape="round" onClick={() => ask(suggestion)}>
                    {suggestion}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-lg bg-primary px-3 py-2 text-white">{message.text}</p>
                </div>
              ) : (
                <AssistantBubble key={message.id} message={message} canSpeak={speechOut.supported} onSpeak={speechOut.speak} />
              ),
            )
          )}
          <div ref={endRef} />
        </div>

        <form
          className="flex items-center gap-2 border-t border-line p-3"
          onSubmit={(event) => {
            event.preventDefault();
            ask(draft);
          }}
        >
          <Input
            aria-label="Ask the Copilot"
            placeholder="Ask about this event..."
            value={draft}
            maxLength={500}
            onChange={(event) => setDraft(event.target.value)}
            disabled={isStreaming}
          />
          {speechIn.supported && (
            <Tooltip title={speechIn.listening ? "Stop listening" : "Speak your question (the browser sends audio to its speech service)"}>
              <Button
                aria-label={speechIn.listening ? "Stop listening" : "Speak your question"}
                aria-pressed={speechIn.listening}
                icon={speechIn.listening ? <AudioMutedOutlined /> : <AudioOutlined />}
                onClick={speechIn.listening ? speechIn.stop : speechIn.start}
                disabled={isStreaming}
              />
            </Tooltip>
          )}
          {isStreaming ? (
            <Button aria-label="Stop" icon={<StopOutlined />} onClick={stop} />
          ) : (
            <Button type="primary" htmlType="submit" aria-label="Send" icon={<SendOutlined />} disabled={!draft.trim()} />
          )}
        </form>
      </Drawer>
    </>
  );
}
