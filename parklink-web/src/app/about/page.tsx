import type { Metadata } from "next";
import { InfoPage } from "@/components/marketing/info-page";

export const metadata: Metadata = { title: "About — PakLink" };

export default function AboutPage() {
  return (
    <InfoPage
      eyebrow="About PakLink"
      title="Reach the driver. Never see the number."
      intro="PakLink is a vehicle communication network built in Pakistan. A QR sticker on the windscreen lets anyone report a problem with a car, and lets the owner answer, without either side learning the other's phone number."
      withCta
      sections={[
        {
          heading: "Why we built it",
          body: (
            <p>
              Blocked driveways, lights left on and scrapes in car parks all end the same way: someone searching for an owner they cannot reach.
              Writing a phone number on a windscreen solves that, and exposes the owner to everyone who walks past. PakLink keeps the convenience
              and removes the exposure.
            </p>
          ),
        },
        {
          heading: "How privacy works",
          body: (
            <p>
              Messages and calls are relayed through PakLink. The person who scans sees a page for the vehicle, never the owner&apos;s number,
              and the owner sees the report, never the scanner&apos;s number unless they choose to share it.
            </p>
          ),
        },
        {
          heading: "Beyond the windscreen",
          body: (
            <p>
              Event organisers, societies and venues use PakLink to register guests&apos; cars, check them in at the gate and handle incidents live,
              with staff accounts limited to the tools they need.
            </p>
          ),
        },
      ]}
    />
  );
}
