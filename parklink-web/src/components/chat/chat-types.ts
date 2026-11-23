export type ChatRole = "SCANNER" | "OWNER";

export interface ChatMessage {
  id: string;
  content: string;
  /** SYSTEM messages record what happened to a call; see lib/call-events.ts. */
  messageType?: "TEXT" | "IMAGE" | "LOCATION" | "SYSTEM";
  mediaUrl?: string;
  latitude?: number;
  longitude?: number;
  createdAt: string;
  senderRole: ChatRole;
  clientMessageId: string | null;
  status?: "PENDING" | "SENT" | "DELIVERED" | "READ" | "FAILED";
}
