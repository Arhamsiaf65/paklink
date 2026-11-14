import type { ReactNode } from "react";

interface AuthHeaderProps {
  title: string;
  subtitle: ReactNode;
  /** For multi-step flows, e.g. { current: 1, total: 2 } shows "Step 1 of 2". */
  step?: { current: number; total: number };
}

/** Title block shared by the sign-in, sign-up and password reset cards. */
export function AuthHeader({ title, subtitle, step }: AuthHeaderProps) {
  return (
    <header className="mb-8">
      {step && (
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary-text">
          Step {step.current} of {step.total}
        </p>
      )}
      <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text">{title}</h1>
      <p className="mt-2 text-text-dim">{subtitle}</p>
    </header>
  );
}
