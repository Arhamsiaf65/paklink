"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { createContact, deleteContact, fetchContacts, type NewEmergencyContact } from "@/services/contact.service";

const CONTACTS_QUERY_KEY = ["contacts"] as const;

export function useContacts() {
  return useQuery({ queryKey: CONTACTS_QUERY_KEY, queryFn: fetchContacts });
}

export function useCreateContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contact: NewEmergencyContact) => createContact(contact),
    onSuccess: (_, contact) => {
      notify.success(`${contact.name} added to your emergency contacts.`);
      return queryClient.invalidateQueries({ queryKey: CONTACTS_QUERY_KEY });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to add contact.")),
  });
}

export function useDeleteContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (contactId: string) => deleteContact(contactId),
    onSuccess: () => {
      notify.success("Contact removed.");
      return queryClient.invalidateQueries({ queryKey: CONTACTS_QUERY_KEY });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to remove contact.")),
  });
}
