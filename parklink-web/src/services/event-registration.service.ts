import { api } from "@/lib/api";

export interface RegistrationRequest {
  plateNumber: string;
  phoneNumber: string;
  rememberDriver: boolean;
}

/** Texts a code to the driver's number; the answer is what the next step needs. */
export async function requestEventRegistration(publicToken: string, request: RegistrationRequest): Promise<{ registrationId: string; maskedPhone: string }> {
  const response = await api.post(`/public/events/${publicToken}/registrations`, request);
  return response.data.data;
}

export async function confirmEventRegistration(publicToken: string, registrationId: string, code: string): Promise<{ plateNumber: string; eventName: string }> {
  const response = await api.post(`/public/events/${publicToken}/registrations/confirm`, { registrationId, code });
  return response.data.data;
}
