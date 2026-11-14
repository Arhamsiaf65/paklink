import { Container } from "@/components/common/container";
import { SectionHeading } from "@/components/common/section-heading";
import { FadeIn } from "@/components/animations/fade-in";
import { COMPARISON_ROWS } from "@/constants/site";

export function ComparisonSection() {
  return (
    <section id="compare" className="py-24">
      <Container>
        <FadeIn>
          <SectionHeading
            eyebrow="Comparison"
            title="Where the sticker-based tools stop."
            description="Raabta and Qonnect only work if a visitor already has a QR sticker applied. PakLink doesn't need one."
          />
        </FadeIn>

        <FadeIn className="overflow-x-auto rounded-md border border-border">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr>
                <th className="border-b border-border px-5 py-4 text-left font-medium text-ink">
                  Feature
                </th>
                <th className="border-b border-border px-5 py-4 text-left font-mono text-[11px] font-medium uppercase tracking-wide text-ink-dim">
                  Raabta
                </th>
                <th className="border-b border-border px-5 py-4 text-left font-mono text-[11px] font-medium uppercase tracking-wide text-ink-dim">
                  Qonnect
                </th>
                <th className="border-b border-border px-5 py-4 text-left font-mono text-[11px] font-medium uppercase tracking-wide text-ink-dim">
                  PakLink
                </th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature}>
                  <td className="border-b border-border px-5 py-4 font-medium text-ink">
                    {row.feature}
                  </td>
                  <td className="border-b border-border px-5 py-4 text-ink-dim">
                    {row.raabta}
                  </td>
                  <td className="border-b border-border px-5 py-4 text-ink-dim">
                    {row.qonnect}
                  </td>
                  <td className="border-b border-border px-5 py-4 font-medium text-gold-bright">
                    {row.parklink}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </FadeIn>
      </Container>
    </section>
  );
}
