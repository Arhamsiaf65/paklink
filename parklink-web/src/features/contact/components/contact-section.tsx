import { Container } from "@/components/common/container";
import { Eyebrow } from "@/components/common/eyebrow";
import { FadeIn } from "@/components/animations/fade-in";
import { ContactForm } from "@/features/contact/components/contact-form";

export function ContactSection() {
  return (
    <section id="cta" className="py-28">
      <Container className="mx-auto max-w-[640px] text-center">
        <FadeIn>
          <Eyebrow className="justify-center">Get started</Eyebrow>
          <h2 className="mb-4 font-display text-[clamp(28px,3.4vw,38px)] font-medium leading-[1.15]">
            Bring PakLink to your campus, hospital, or venue.
          </h2>
          <p className="mx-auto mb-10 max-w-[420px] text-[15.5px] text-ink-dim">
            Built for controlled environments where a fast, private response
            actually matters.
          </p>
        </FadeIn>
        <FadeIn delay={0.1} className="text-left">
          <ContactForm />
        </FadeIn>
      </Container>
    </section>
  );
}
