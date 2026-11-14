import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { GitHubIcon, LinkedInIcon, XIcon, YouTubeIcon } from "@/components/layout/social-icons";
import { SOCIAL_LINKS } from "@/constants/links";

const LEGAL_LINKS = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/contact", label: "Contact Us" },
  { href: "/events", label: "Event Parking" },
] as const;

const SOCIALS = [
  { href: SOCIAL_LINKS.youtube, label: "PakLink on YouTube", Icon: YouTubeIcon },
  { href: SOCIAL_LINKS.x, label: "PakLink on X", Icon: XIcon },
  { href: SOCIAL_LINKS.linkedin, label: "PakLink on LinkedIn", Icon: LinkedInIcon },
  { href: SOCIAL_LINKS.github, label: "PakLink on GitHub", Icon: GitHubIcon },
] as const;

/** Footer of the public website: logo, legal links, social icons and copyright. */
export function Footer() {
  return (
    <footer className="bg-paper">
      <div className="mx-auto max-w-[1200px] px-4 pb-8 pt-14 md:px-6">
        <div className="flex flex-col items-start gap-8 md:flex-row md:items-center md:justify-between">
          <BrandLogo size={44} />
          <nav aria-label="Legal and support">
            <ul className="flex flex-wrap items-center gap-y-2 text-sm text-text-dim">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href} className="flex items-center after:mx-3 after:h-3.5 after:w-px after:bg-line last:after:hidden">
                  <Link href={link.href} className="!text-text-dim transition-colors hover:!text-text">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <ul className="flex items-center gap-5 text-[26px] text-text">
            {SOCIALS.map(({ href, label, Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="block !text-text transition-colors hover:!text-primary-text">
                  <Icon />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-10 border-t border-line pt-6">
          <p className="text-sm text-text-dim">© {new Date().getFullYear()} PakLink. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
