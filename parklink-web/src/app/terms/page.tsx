import type { Metadata } from "next";
import { InfoPage } from "@/components/marketing/info-page";
import { SUPPORT_EMAIL } from "@/constants/links";

export const metadata: Metadata = { title: "Terms of Service — PakLink" };

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Terms of Service"
      intro="The ground rules for using PakLink stickers, accounts and event tools."
      sections={[
        {
          heading: "Using PakLink",
          body: <p>You must provide accurate details, keep your account secure, and attach stickers only to vehicles you are entitled to use.</p>,
        },
        {
          heading: "Acceptable use",
          body: (
            <p>
              Reports and messages must be genuine. Do not use PakLink to harass, to attempt to identify an owner&apos;s phone number, or to send
              spam. We may suspend accounts that do.
            </p>
          ),
        },
        {
          heading: "Stickers and payment",
          body: <p>Stickers are a one-time purchase with no subscription for drivers. Pay by card or cash on delivery. Event fees are shown before you confirm an event.</p>,
        },
        {
          heading: "Emergencies",
          body: <p>PakLink helps people reach vehicle owners but is not an emergency service. In an emergency, contact the relevant authorities directly.</p>,
        },
        {
          heading: "Questions",
          body: (
            <p>
              Contact{" "}
              <a className="text-primary-text underline" href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
