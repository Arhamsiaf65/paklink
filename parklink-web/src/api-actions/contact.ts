import axios from "axios";
import type { ContactFormSchema } from "@/features/contact/schemas/contact.schema";

export interface ContactResponse {
  success: boolean;
  message: string;
}

/**
 * Posts a demo request to the internal API route. Kept separate from the
 * service layer so the transport (axios, headers, base URL) can change
 * without touching calling code.
 */
export async function submitContactRequest(
  payload: ContactFormSchema,
): Promise<ContactResponse> {
  const { data } = await axios.post<ContactResponse>("/api/contact", payload);
  return data;
}
