export interface NavItem {
  label: string;
  href: string;
}

export interface ProblemItem {
  index: string;
  title: string;
  description: string;
}

export interface FlowStep {
  step: number;
  title: string;
  description: string;
}

export interface Feature {
  title: string;
  description: string;
  icon: string;
}

export interface ComparisonRow {
  feature: string;
  raabta: string;
  qonnect: string;
  parklink: string;
}

export interface ContactFormValues {
  name: string;
  organization: string;
  email: string;
  venueType: "university" | "hospital" | "corporate" | "event-venue" | "other";
  message: string;
}
