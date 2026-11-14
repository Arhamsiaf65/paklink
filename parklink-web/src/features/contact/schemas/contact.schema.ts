import { z } from "zod";

export const contactFormSchema = z.object({
  name: z.string().min(2, "Enter your full name."),
  organization: z.string().min(2, "Enter your organization's name."),
  email: z.string().email("Enter a valid email address."),
  venueType: z.enum(["university", "hospital", "corporate", "event-venue", "other"], {
    errorMap: () => ({ message: "Select a venue type." }),
  }),
  message: z.string().min(10, "Tell us a little about your venue (10+ characters)."),
});

export type ContactFormSchema = z.infer<typeof contactFormSchema>;
