import type { Metadata } from "next";
import { InfoPage } from "@/components/marketing/info-page";
import { SUPPORT_EMAIL } from "@/constants/links";

export const metadata: Metadata = { title: "Contact Us — PakLink" };

export default function ContactPage() {
  return (
    <InfoPage
      eyebrow="Contact"
      title="We're here to help"
      intro="Questions about stickers, orders or running an event with PakLink? Get in touch and we'll reply as soon as we can."
      sections={[
        {
          heading: "Email",
          body: (
            <p>
              <a className="text-lg font-semibold text-primary-text underline" href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>
            </p>
          ),
        },
        {
          heading: "Lost sticker or account problem?",
          body: <p>Signed-in drivers can report a lost sticker instantly from the dashboard; it stops working immediately.</p>,
        },
      ]}
    />
  );
}
