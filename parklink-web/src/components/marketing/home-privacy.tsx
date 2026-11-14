"use client";

import { motion } from "framer-motion";
import { CheckCircleFilled, LockFilled, UserOutlined } from "@ant-design/icons";
import { Reveal } from "@/components/motion/reveal";
import { BrandMark } from "@/components/brand/brand-logo";
import { SectionIntro } from "@/components/marketing/section-intro";

const GUARANTEES = [
  "Messages and calls are relayed through PakLink",
  "The scanner never sees your phone number",
  "You decide whether to reply, call back or ignore",
];

const ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0 },
};

/** Round avatar used on both sides of the conversation. */
function Avatar({ tone }: { tone: "guest" | "owner" }) {
  return (
    <span className={tone === "owner" ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-fill text-brand-ink" : "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-text"} aria-hidden="true">
      <UserOutlined />
    </span>
  );
}

/** A two-message conversation with PakLink's relay badge between the messages and the owner's number masked. */
function RelayConversation() {
  return (
    <div className="relative">
      <div className="absolute -inset-4 rounded-[44px] bg-gradient-to-br from-brand-mint to-transparent opacity-70" aria-hidden="true" />
      <motion.div
        className="relative space-y-5 rounded-[32px] border border-line bg-card p-6 shadow-lg md:p-8"
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.35 }}
        variants={{ visible: { transition: { staggerChildren: 0.5 } } }}
      >
        <motion.div variants={ITEM_VARIANTS} className="flex items-center gap-3">
          <Avatar tone="guest" />
          <p className="rounded-2xl rounded-bl-md bg-primary-soft px-4 py-3 text-sm font-medium text-text">Your car is blocking my gate</p>
        </motion.div>

        <motion.div variants={ITEM_VARIANTS} className="flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1 bg-line" />
          <span className="flex items-center gap-2 rounded-full bg-primary-soft px-4 py-2 text-xs font-bold text-primary-text">
            <BrandMark size={16} />
            Relayed by PakLink
          </span>
          <span className="h-px flex-1 bg-line" />
        </motion.div>

        <motion.div variants={ITEM_VARIANTS} className="flex flex-row-reverse items-center gap-3">
          <Avatar tone="owner" />
          <p className="rounded-2xl rounded-br-md bg-brand-fill px-4 py-3 text-sm font-medium text-brand-ink">On my way</p>
        </motion.div>

        <motion.p variants={ITEM_VARIANTS} className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-paper-dim py-3 font-mono text-sm font-semibold tracking-wider text-text">
          <LockFilled className="text-brand-fill" aria-hidden="true" />
          +92 3•• ••• ••••
        </motion.p>
      </motion.div>
    </div>
  );
}

/** "Your number stays yours" section: the promise on the left, a minimal conversation on the right. */
export function HomePrivacy() {
  return (
    <section className="bg-paper-dim py-16 md:py-24">
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 px-4 md:grid-cols-2 md:px-6">
        <Reveal>
          <SectionIntro eyebrow="Privacy First" title={<>Your number <span className="text-brand-accent">stays yours.</span></>} subtitle="PakLink sits between the person who scans and you, so a blocked driveway never turns into a phone number on the internet." />
          <ul className="mt-8 space-y-4">
            {GUARANTEES.map((text) => (
              <li key={text} className="flex items-start gap-3 text-text">
                <CheckCircleFilled className="mt-1 text-lg text-brand-fill" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.15}>
          <RelayConversation />
        </Reveal>
      </div>
    </section>
  );
}
