import { api } from "@/lib/api";

export type SupportStatus = "OPEN" | "RESOLVED";

export interface SupportRequest {
  id: string;
  subject: string;
  message: string;
  status: SupportStatus;
  /** Support's answer, once the request is resolved with one. */
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
}

export interface NewSupportRequest {
  subject: string;
  message: string;
  email: string;
}

export const fetchSupportRequests = async (): Promise<SupportRequest[]> => (await api.get("/support/queries")).data.queries ?? [];

export const createSupportRequest = async (request: NewSupportRequest): Promise<void> => {
  await api.post("/support/queries", request);
};
