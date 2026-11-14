import type { Metadata } from "next";
import { InfoPage } from "@/components/marketing/info-page";
import { SUPPORT_EMAIL } from "@/constants/links";

export const metadata: Metadata = { title: "Privacy Policy — PakLink" };

export default function PrivacyPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="What PakLink collects, why, and the choices you have. In short: your phone number is never shown to the people who scan your sticker."
      sections={[
        {
          heading: "What we collect",
          body: (
            <p>
              Your name, phone number and email when you create an account; the vehicles you link to stickers; delivery details for orders; and the
              reports, messages and call records that pass through PakLink when someone scans your sticker.
            </p>
          ),
        },
        {
          heading: "How we use it",
          body: (
            <p>
              To deliver your sticker, verify your phone, notify you when someone reports your vehicle, relay messages and calls anonymously, and
              keep the service secure. We do not sell your personal data.
            </p>
          ),
        },
        {
          heading: "Who sees what",
          body: (
            <p>
              People who scan your sticker see a page for the vehicle and the problem options, not your number. Emergency contacts you add are told
              about serious incidents. Card payments are processed by Stripe; we never store full card numbers.
            </p>
          ),
        },
        {
          heading: "Your choices",
          body: (
            <p>
              You can report a sticker lost, remove a vehicle, or ask us to delete your account and data. Write to{" "}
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
