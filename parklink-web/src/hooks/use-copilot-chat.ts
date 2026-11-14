"use client";

import { useCallback, useReducer, useRef } from "react";
import { CopilotRequestError, streamCopilotAnswer } from "@/services/copilot.service";
import type { ChatTurn, CopilotBlock, CopilotEvent, ToolStatus } from "@/types/copilot";

export interface ToolChip {
  id: string;
  label: string;
  status: ToolStatus;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  tools: ToolChip[];
  blocks: CopilotBlock[];
  mode: "live" | "offline" | null;
  status: "streaming" | "done" | "error";
  error?: string;
}

type Action =
  | { type: "ask"; user: ChatMessage; assistant: ChatMessage }
  | { type: "event"; id: string; event: CopilotEvent }
  | { type: "fail"; id: string; message: string }
  | { type: "stopped"; id: string }
  | { type: "reset" };

/** Applies one streamed event to the assistant message it belongs to. */
function applyEvent(message: ChatMessage, event: CopilotEvent): ChatMessage {
  switch (event.type) {
    case "meta":
      return { ...message, mode: event.mode };
    case "tool": {
      const exists = message.tools.some((tool) => tool.id === event.id);
      const chip = { id: event.id, label: event.label, status: event.status };
      return { ...message, tools: exists ? message.tools.map((tool) => (tool.id === event.id ? chip : tool)) : [...message.tools, chip] };
    }
    case "block":
      return { ...message, blocks: [...message.blocks, event.block] };
    case "text":
      return { ...message, text: message.text + event.delta };
    case "done":
      return { ...message, status: "done" };
    case "error":
      return { ...message, status: "error", error: event.message };
  }
}

function reducer(state: ChatMessage[], action: Action): ChatMessage[] {
  switch (action.type) {
    case "ask":
      return [...state, action.user, action.assistant];
    case "event":
      return state.map((message) => (message.id === action.id ? applyEvent(message, action.event) : message));
    case "fail":
      return state.map((message) => (message.id === action.id ? { ...message, status: "error", error: action.message } : message));
    case "stopped":
      return state.map((message) => (message.id === action.id && message.status === "streaming" ? { ...message, status: "done" } : message));
    case "reset":
      return [];
  }
}

const HISTORY_TURNS = 10;

const newId = () => crypto.randomUUID();

/** The Copilot conversation for one event: sends a question, folds the streamed events into messages, and can stop or clear. */
export function useCopilotChat(eventId: string) {
  const [messages, dispatch] = useReducer(reducer, []);
  const abortRef = useRef<AbortController | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const isStreaming = messages.at(-1)?.status === "streaming";

  const send = useCallback(
    async (question: string) => {
      const text = question.trim();
      if (!text || abortRef.current) return;

      const user: ChatMessage = { id: newId(), role: "user", text, tools: [], blocks: [], mode: null, status: "done" };
      const assistant: ChatMessage = { id: newId(), role: "assistant", text: "", tools: [], blocks: [], mode: null, status: "streaming" };
      const history: ChatTurn[] = [...messages, user]
        .filter((message) => message.text && message.status !== "error")
        .slice(-HISTORY_TURNS)
        .map(({ role, text: turnText }) => ({ role, text: turnText }));

      dispatch({ type: "ask", user, assistant });
      const controller = new AbortController();
      abortRef.current = controller;
      activeIdRef.current = assistant.id;
      try {
        await streamCopilotAnswer({ eventId, messages: history, signal: controller.signal, onEvent: (event) => dispatch({ type: "event", id: assistant.id, event }) });
        dispatch({ type: "stopped", id: assistant.id });
      } catch (error) {
        if (controller.signal.aborted) dispatch({ type: "stopped", id: assistant.id });
        else {
          console.error("[copilot] request failed", error);
          dispatch({ type: "fail", id: assistant.id, message: error instanceof CopilotRequestError ? error.message : "The Copilot could not answer right now." });
        }
      } finally {
        abortRef.current = null;
        activeIdRef.current = null;
      }
    },
    [eventId, messages],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "reset" });
  }, []);

  return { messages, isStreaming, send, stop, reset };
}
