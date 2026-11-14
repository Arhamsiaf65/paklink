import {
  PhoneCall,
  ScanLine,
  QrCode,
  CalendarClock,
  ShieldCheck,
  ListChecks,
  Gauge,
  Layers,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  "phone-call": PhoneCall,
  "scan-line": ScanLine,
  "qr-code": QrCode,
  "calendar-clock": CalendarClock,
  "shield-check": ShieldCheck,
  "list-checks": ListChecks,
  gauge: Gauge,
  layers: Layers,
};

/**
 * Resolves a feature's string icon key (kept in constants/site.ts, not in
 * JSX) to its Lucide component, so content stays framework-agnostic data.
 */
export function FeatureIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICON_MAP[name] ?? ShieldCheck;
  return <Icon className={className} strokeWidth={1.6} />;
}
