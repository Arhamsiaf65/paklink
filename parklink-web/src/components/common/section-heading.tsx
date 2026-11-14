import { Eyebrow } from "@/components/common/eyebrow";

interface SectionHeadingProps {
  eyebrow: string;
  title: React.ReactNode;
  description?: string;
  align?: "left" | "center";
}

/**
 * Consistent heading block: eyebrow label, serif title, supporting copy.
 * Reused by every section so the type rhythm never drifts.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
}: SectionHeadingProps) {
  return (
    <div
      className={
        align === "center"
          ? "mx-auto mb-14 max-w-[560px] text-center"
          : "mb-14 max-w-[560px]"
      }
    >
      <Eyebrow className={align === "center" ? "justify-center" : ""}>
        {eyebrow}
      </Eyebrow>
      <h2 className="mb-3.5 font-display text-[clamp(28px,3.4vw,38px)] font-medium leading-[1.15]">
        {title}
      </h2>
      {description && (
        <p className="text-[15.5px] text-ink-dim">{description}</p>
      )}
    </div>
  );
}
