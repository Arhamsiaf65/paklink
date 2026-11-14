import { cn } from "@/lib/utils";

export function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-4 flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.12em] text-gold before:h-px before:w-5 before:bg-gold",
        className,
      )}
    >
      {children}
    </div>
  );
}
