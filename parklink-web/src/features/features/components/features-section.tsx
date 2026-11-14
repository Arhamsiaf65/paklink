import { Container } from "@/components/common/container";
import { SectionHeading } from "@/components/common/section-heading";
import { FadeIn } from "@/components/animations/fade-in";
import { StaggerGroup } from "@/components/animations/stagger-group";
import { FeatureIcon } from "@/features/features/components/feature-icon";
import { FEATURES } from "@/constants/site";

export function FeaturesSection() {
  return (
    <section id="features" className="border-y border-border bg-bg-alt py-24">
      <Container>
        <FadeIn>
          <SectionHeading
            eyebrow="What's included"
            title="Built for gates, not garages."
            description="Every module a security team needs to run parking for a campus, hospital, or event venue."
          />
        </FadeIn>

        <StaggerGroup className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <FadeIn
              key={feature.title}
              className="bg-bg-alt p-7 transition-colors duration-200 hover:bg-[#191919]"
            >
              <div className="mb-4 flex h-[34px] w-[34px] items-center justify-center rounded-md border border-border text-gold">
                <FeatureIcon name={feature.icon} className="h-4 w-4" />
              </div>
              <h3 className="mb-2 text-[15.5px] font-semibold">{feature.title}</h3>
              <p className="text-[13.5px] text-ink-dim">{feature.description}</p>
            </FadeIn>
          ))}
        </StaggerGroup>
      </Container>
    </section>
  );
}
