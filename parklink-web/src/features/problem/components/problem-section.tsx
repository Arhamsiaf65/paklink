import { Container } from "@/components/common/container";
import { SectionHeading } from "@/components/common/section-heading";
import { FadeIn } from "@/components/animations/fade-in";
import { StaggerGroup } from "@/components/animations/stagger-group";
import { PROBLEM_ITEMS } from "@/constants/site";

export function ProblemSection() {
  return (
    <section className="border-y border-border bg-bg-alt py-24">
      <Container>
        <FadeIn>
          <SectionHeading
            eyebrow="The problem"
            title="Every venue has the same 2am problem."
            description="A blocked car, a headlight left on, a driver who can't be found — and no way to reach them without handing out their phone number."
          />
        </FadeIn>

        <StaggerGroup className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-3">
          {PROBLEM_ITEMS.map((item) => (
            <FadeIn key={item.index} className="bg-bg-alt p-8">
              <span className="mb-3.5 block font-mono text-[11px] tracking-wide text-gold">
                {item.index}
              </span>
              <h3 className="mb-2.5 font-display text-[19px] font-medium">{item.title}</h3>
              <p className="text-sm text-ink-dim">{item.description}</p>
            </FadeIn>
          ))}
        </StaggerGroup>
      </Container>
    </section>
  );
}
