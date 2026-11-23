"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Alert, Button, Drawer, Input, Tag } from "antd";
import type { TextAreaRef } from "antd/es/input/TextArea";
import { BulbOutlined, EnvironmentOutlined, PictureOutlined, PlusOutlined, SendOutlined, TranslationOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";

interface OwnerTools {
  onSuggest: () => void;
  onTranslate: () => void;
  suggesting: boolean;
  translating: boolean;
  suggestions: string[];
  translation: string | null;
  onSendSuggestion: (reply: string) => void;
  onClearTranslation: () => void;
}

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  /** The chat is over or the connection is down: nothing can be sent. */
  disabled: boolean;
  placeholder: string;
  onPickPhoto: () => void;
  uploadingPhoto: boolean;
  onShareLocation: () => void;
  /** Only the owner has suggested replies and translation. */
  ownerTools?: OwnerTools;
  inputRef: React.RefObject<TextAreaRef>;
}

interface SheetAction {
  key: string;
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
  loading?: boolean;
}

/** On a phone Enter adds a new line (the send button sends); with a keyboard Enter sends. */
const isTouchDevice = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** Docked message bar: one "+" for everything extra, the field, and send. */
export function ChatComposer({ value, onChange, onSubmit, disabled, placeholder, onPickPhoto, uploadingPhoto, onShareLocation, ownerTools, inputRef }: ChatComposerProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const actions: SheetAction[] = [
    { key: "photo", label: "Photo", icon: <PictureOutlined />, onSelect: onPickPhoto, loading: uploadingPhoto },
    { key: "location", label: "Location", icon: <EnvironmentOutlined />, onSelect: onShareLocation },
    ...(ownerTools
      ? [
          { key: "suggest", label: "Suggest replies", icon: <BulbOutlined />, onSelect: ownerTools.onSuggest, loading: ownerTools.suggesting },
          { key: "translate", label: "Translate", icon: <TranslationOutlined />, onSelect: ownerTools.onTranslate, loading: ownerTools.translating },
        ]
      : []),
  ];

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (value.trim() && !disabled) onSubmit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || isTouchDevice()) return;
    event.preventDefault();
    submit();
  };

  return (
    <div className="shrink-0 border-t border-line bg-card pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {ownerTools && (ownerTools.suggestions.length > 0 || ownerTools.translation) && (
        <div className="mx-auto max-w-2xl space-y-2 px-3 pt-3 sm:px-4">
          {ownerTools.translation && <Alert type="info" showIcon closable onClose={ownerTools.onClearTranslation} title={`In English: ${ownerTools.translation}`} />}
          {ownerTools.suggestions.length > 0 && (
            <div className="scroll-chips -mx-3 flex gap-2 overflow-x-auto px-3 pb-1" aria-label="Suggested replies">
              {ownerTools.suggestions.map((reply) => (
                <Tag
                  key={reply}
                  className="!m-0 !shrink-0 !cursor-pointer !rounded-full !border-primary !bg-primary-soft !px-3.5 !py-1.5 !text-sm !text-primary-text"
                  onClick={() => ownerTools.onSendSuggestion(reply)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => event.key === "Enter" && ownerTools.onSendSuggestion(reply)}
                >
                  {reply}
                </Tag>
              ))}
            </div>
          )}
        </div>
      )}

      <form ref={formRef} onSubmit={submit} className="mx-auto flex max-w-2xl items-end gap-2 px-3 pt-2 sm:px-4">
        <Button shape="circle" size="large" icon={<PlusOutlined />} disabled={disabled} onClick={() => setSheetOpen(true)} aria-label="Attach or more" className="!mb-0.5 shrink-0" />
        <Input.TextArea
          ref={inputRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={1000}
          autoSize={{ minRows: 1, maxRows: 4 }}
          aria-label="Message"
          className={cn("!rounded-[22px] !px-4 !py-2.5")}
        />
        <Button type="primary" shape="circle" size="large" htmlType="submit" icon={<SendOutlined />} aria-label="Send message" disabled={!value.trim() || disabled} className="!mb-0.5 shrink-0" />
      </form>

      <Drawer placement="bottom" open={sheetOpen} onClose={() => setSheetOpen(false)} size="auto" closable={false} className="mobile-sheet" aria-label="Attach or more" styles={{ body: { padding: "8px 16px 16px" } }}>
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-text-faint/40" aria-hidden="true" />
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
          {actions.map((action) => (
            <li key={action.key}>
              <button
                type="button"
                disabled={action.loading}
                onClick={() => {
                  setSheetOpen(false);
                  action.onSelect();
                }}
                className="flex h-24 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-paper text-text transition-colors active:bg-primary-soft"
              >
                <span className="text-2xl text-primary-text">{action.icon}</span>
                <span className="text-sm font-medium">{action.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </Drawer>
    </div>
  );
}
