import type {
  NavItem,
  ProblemItem,
  FlowStep,
  Feature,
  ComparisonRow,
} from "@/types";

export const SITE = {
  name: "PakLink",
  tagline: "Anonymous vehicle contact for controlled parking environments.",
  institution: "COMSATS University Islamabad · Sahiwal Campus",
};

export const NAV_ITEMS: NavItem[] = [
  { label: "How it works", href: "#how" },
  { label: "Features", href: "#features" },
  { label: "Comparison", href: "#compare" },
];

export const PROBLEM_ITEMS: ProblemItem[] = [
  {
    index: "01",
    title: "No contact mechanism",
    description:
      "Manual announcements and floor-by-floor searches waste time during real emergencies.",
  },
  {
    index: "02",
    title: "Exposed phone numbers",
    description:
      "Sticker-based systems require printing a driver's real number where anyone can see it.",
  },
  {
    index: "03",
    title: "Unregistered visitors",
    description:
      "One-off guests and event attendees have no sticker, no QR code, and no way to be identified.",
  },
];

export const FLOW_STEPS: FlowStep[] = [
  {
    step: 1,
    title: "Identify the vehicle",
    description:
      "Scan a driver's QR code, or let the gate camera read the plate with on-device OCR.",
  },
  {
    step: 2,
    title: "Match the record",
    description:
      "PakLink checks the plate or code against registered drivers and temporary event entries.",
  },
  {
    step: 3,
    title: "Connect, anonymously",
    description:
      "A masked WhatsApp message or Twilio call reaches the driver — no number ever shown.",
  },
];

export const FEATURES: Feature[] = [
  {
    title: "Anonymous calling & text",
    description: "Twilio voice and WhatsApp messaging, both fully number-masked.",
    icon: "phone-call",
  },
  {
    title: "Plate recognition",
    description: "PaddleOCR reads plates at the gate — no manual entry for guests.",
    icon: "scan-line",
  },
  {
    title: "QR registration",
    description:
      "Permanent driver accounts or one-time event check-ins, generated instantly.",
    icon: "qr-code",
  },
  {
    title: "Event lifecycle",
    description: "Temporary visitor data expires automatically after the event ends.",
    icon: "calendar-clock",
  },
  {
    title: "Role-based access",
    description: "Separate permissions for admins, organization managers, and guards.",
    icon: "shield-check",
  },
  {
    title: "Audit trail",
    description: "Every alert and call is logged for liability and incident review.",
    icon: "list-checks",
  },
  {
    title: "Rate limiting",
    description: "Capped alerts per vehicle keep the system from being abused.",
    icon: "gauge",
  },
  {
    title: "Multi-venue tiers",
    description: "Allocate SMS and call quotas separately per organization.",
    icon: "layers",
  },
];

export const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Scanner interface",
    raabta: "Mobile app required",
    qonnect: "Web browser",
    parklink: "Web browser",
  },
  {
    feature: "Unregistered vehicles",
    raabta: "Cannot process",
    qonnect: "Cannot process",
    parklink: "Identified via plate OCR",
  },
  {
    feature: "Voice calls",
    raabta: "In-app only",
    qonnect: "Not supported",
    parklink: "Anonymous Twilio calling",
  },
  {
    feature: "Event check-in lifecycle",
    raabta: "Not supported",
    qonnect: "Not supported",
    parklink: "Auto-expiring registration",
  },
  {
    feature: "Business model",
    raabta: "App downloads",
    qonnect: "Physical tag sales",
    parklink: "Institutional licensing",
  },
];

export const DEMO_PLATES = ["ABC · 421", "LEA · 908", "MN · 987"];
