"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import {
  contactFormSchema,
  type ContactFormSchema,
} from "@/features/contact/schemas/contact.schema";
import { submitContactRequest } from "@/api-actions/contact";

/**
 * Owns all contact-form state and submission logic so the presentational
 * <ContactForm /> component stays free of business logic.
 */
export function useContactForm() {
  const form = useForm<ContactFormSchema>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: "",
      organization: "",
      email: "",
      venueType: "university",
      message: "",
    },
  });

  const mutation = useMutation({
    mutationFn: submitContactRequest,
    onSuccess: () => form.reset(),
  });

  const onSubmit = form.handleSubmit((values) => mutation.mutate(values));

  return { form, onSubmit, mutation };
}
