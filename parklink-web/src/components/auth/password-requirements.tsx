import { CheckCircleFilled, MinusCircleOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";
import { PASSWORD_REQUIREMENTS } from "@/lib/password-policy";

interface PasswordRequirementsProps {
  /** The password being typed; each requirement ticks as it is met. */
  password: string;
  className?: string;
}

/** Live checklist under a new-password field, so the rules are visible before the form is submitted. */
export function PasswordRequirements({ password, className }: PasswordRequirementsProps) {
  return (
    <ul className={cn("grid grid-cols-1 gap-1 text-xs sm:grid-cols-2", className)} aria-label="Password requirements">
      {PASSWORD_REQUIREMENTS.map((requirement) => {
        const met = requirement.isMet(password);
        return (
          <li key={requirement.key} className={cn("flex items-center gap-1.5", met ? "text-green-text" : "text-text-faint")}>
            {met ? <CheckCircleFilled aria-hidden /> : <MinusCircleOutlined aria-hidden />}
            <span>
              {requirement.label}
              <span className="sr-only">{met ? " (done)" : " (missing)"}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
