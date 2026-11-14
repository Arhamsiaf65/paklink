import { api } from "@/lib/api";

/**
 * Owner only: blocks the anonymous person in this chat. The chat closes for good and they are
 * disconnected. `ownerToken` is the token from the owner's chat link.
 */
export const blockScanner = async (ownerToken: string): Promise<void> => {
  await api.post(`/contact-session/session/${ownerToken}/block`);
};

export interface ReplySuggestions {
  language: string;
  replies: string[];
  source: "AI" | "CACHE" | "FALLBACK";
}

export interface ReplyTranslation {
  detectedLanguage?: string;
  /** Missing when the AI is offline: there is no offline translation. */
  translation?: string;
  source: "AI" | "CACHE" | "FALLBACK";
}

/** Owner only: three quick replies in the stranger's language. */
export const suggestReplies = async (ownerToken: string): Promise<ReplySuggestions> =>
  (await api.post(`/contact-session/session/${ownerToken}/assist`, { task: "suggest" })).data;

/** Owner only: the stranger's last message in English. */
export const translateLastMessage = async (ownerToken: string): Promise<ReplyTranslation> =>
  (await api.post(`/contact-session/session/${ownerToken}/assist`, { task: "translate" })).data;
