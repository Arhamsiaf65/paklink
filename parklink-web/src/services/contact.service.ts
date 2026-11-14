import { api } from "@/lib/api";

export interface EmergencyContact {
  id: string;
  name: string;
  phoneNumber: string;
  relationship: string | null;
  isEmergency: boolean;
}

export interface NewEmergencyContact {
  name: string;
  /** Full international number, e.g. +923001234567. */
  phoneNumber: string;
  relationship: string;
}

export const fetchContacts = async (): Promise<EmergencyContact[]> => (await api.get("/contacts")).data.contacts ?? [];

export const createContact = async (contact: NewEmergencyContact): Promise<void> => {
  await api.post("/contacts", contact);
};

export const deleteContact = async (contactId: string): Promise<void> => {
  await api.delete(`/contacts/${contactId}`);
};
