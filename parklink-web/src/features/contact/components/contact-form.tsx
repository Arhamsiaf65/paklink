"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useContactForm } from "@/features/contact/hooks/use-contact-form";

const VENUE_OPTIONS: { value: string; label: string }[] = [
  { value: "university", label: "University campus" },
  { value: "hospital", label: "Hospital" },
  { value: "corporate", label: "Corporate office" },
  { value: "event-venue", label: "Wedding hall / event venue" },
  { value: "other", label: "Other" },
];

export function ContactForm() {
  const { form, onSubmit, mutation } = useContactForm();
  const {
    register,
    formState: { errors },
  } = form;

  if (mutation.isSuccess) {
    return (
      <div className="rounded-md border border-border bg-card p-8 text-center">
        <p className="mb-1 font-display text-xl font-medium text-gold-bright">
          Request sent.
        </p>
        <p className="text-sm text-ink-dim">
          Someone from the PakLink team will reach out within one business day.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
      <div>
        <Input placeholder="Full name" {...register("name")} aria-invalid={!!errors.name} />
        {errors.name && <p className="mt-1.5 text-xs text-gold-bright">{errors.name.message}</p>}
      </div>

      <div>
        <Input
          placeholder="Organization"
          {...register("organization")}
          aria-invalid={!!errors.organization}
        />
        {errors.organization && (
          <p className="mt-1.5 text-xs text-gold-bright">{errors.organization.message}</p>
        )}
      </div>

      <div className="sm:col-span-2">
        <Input
          type="email"
          placeholder="Work email"
          {...register("email")}
          aria-invalid={!!errors.email}
        />
        {errors.email && <p className="mt-1.5 text-xs text-gold-bright">{errors.email.message}</p>}
      </div>

      <div className="sm:col-span-2">
        <Select {...register("venueType")} aria-invalid={!!errors.venueType} defaultValue="">
          {VENUE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="sm:col-span-2">
        <Textarea
          placeholder="Tell us about your venue and parking setup"
          rows={4}
          {...register("message")}
          aria-invalid={!!errors.message}
        />
        {errors.message && (
          <p className="mt-1.5 text-xs text-gold-bright">{errors.message.message}</p>
        )}
      </div>

      {mutation.isError && (
        <p className="text-sm text-gold-bright sm:col-span-2">
          Something went wrong sending your request. Please try again.
        </p>
      )}

      <div className="sm:col-span-2">
        <Button type="submit" disabled={mutation.isPending} className="w-full sm:w-auto">
          {mutation.isPending ? "Sending…" : "Send request"}
        </Button>
      </div>
    </form>
  );
}
