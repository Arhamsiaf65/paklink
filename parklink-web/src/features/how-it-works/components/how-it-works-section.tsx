import { Container } from "@/components/common/container";
import { SectionHeading } from "@/components/common/section-heading";
import { FadeIn } from "@/components/animations/fade-in";
import { StaggerGroup } from "@/components/animations/stagger-group";
import { FLOW_STEPS } from "@/constants/site";

export function HowItWorksSection() {
  return (
    <section id="how" className="py-24">
      <Container>
        <FadeIn>
          <SectionHeading
            eyebrow="How it works"
            title="Two ways in. One anonymous line out."
            description="Registered drivers scan their own QR code. Everyone else gets identified automatically at the gate."
          />
        </FadeIn>

        <StaggerGroup className="relative grid grid-cols-1 gap-10 sm:grid-cols-3 sm:gap-0">
          <div className="absolute left-[8%] right-[8%] top-[19px] hidden h-px bg-[repeating-linear-gradient(90deg,#29282A_0_6px,transparent_6px_12px)] sm:block" />
          {FLOW_STEPS.map((step) => (
            <FadeIn key={step.step} className="relative pr-6">
              <div className="relative z-10 mb-5 flex h-[38px] w-[38px] items-center justify-center rounded-full border border-gold bg-bg font-mono text-[13px] text-gold">
                {step.step}
              </div>
              <h3 className="mb-2.5 font-display text-xl font-medium">{step.title}</h3>
              <p className="max-w-[280px] text-sm text-ink-dim">{step.description}</p>
            </FadeIn>
          ))}
        </StaggerGroup>
      </Container>
    </section>
  );
}
