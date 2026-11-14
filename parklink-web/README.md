# ParkLink — Marketing Site

Production-ready Next.js 15 (App Router) landing page for ParkLink, built with
TypeScript, Tailwind CSS, Framer Motion, and React Three Fiber.

## Stack

Next.js 15 · React 19 · TypeScript (strict) · Tailwind CSS · Framer Motion ·
Three.js / React Three Fiber · TanStack Query · React Hook Form · Zod ·
Axios · Lucide Icons

## Getting started

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

## Scripts

| Command        | Description                          |
| -------------- | ------------------------------------- |
| `pnpm dev`     | Start the dev server                  |
| `pnpm build`   | Production build                      |
| `pnpm start`   | Serve the production build            |
| `pnpm lint`    | Run ESLint                            |
| `pnpm format`  | Run Prettier                          |

A Husky pre-commit hook runs `lint-staged` (ESLint + Prettier) on staged files.

## Structure

```
src/
├── app/                  # Routes, layout, API handlers (App Router)
├── api-actions/          # Typed client-side calls into API routes
├── components/
│   ├── common/           # Container, SectionHeading, Eyebrow
│   ├── layout/           # Navbar, Footer
│   ├── ui/                # shadcn-style primitives (Button, Card, Input…)
│   └── animations/       # FadeIn, StaggerGroup (Framer Motion wrappers)
├── features/              # One folder per page section, self-contained
│   ├── hero/              # 3D scene + scan HUD signature element
│   ├── problem/
│   ├── how-it-works/
│   ├── features/
│   ├── comparison/
│   └── contact/           # form + Zod schema + RHF/TanStack hook
├── constants/site.ts       # All copy & structured content (data, not JSX)
├── lib/                   # cn() helper, query client factory
├── config/fonts.ts         # next/font definitions
├── providers/              # Composition root for context providers
└── types/                  # Shared TypeScript interfaces
```

## Design notes

- Content lives in `constants/site.ts`, not hardcoded in JSX — sections are
  presentational and map over typed arrays.
- The hero's 3D canvas (`features/hero/components/hero-scene.tsx`) is loaded
  via `next/dynamic` with `ssr: false` since WebGL requires `window`.
- All motion respects `prefers-reduced-motion` via `useReducedMotion()` and a
  global CSS override in `globals.css`.
- The contact form's business logic lives in `use-contact-form.ts`; the
  component itself is purely presentational.

## Known gaps for production

- `app/api/contact/route.ts` validates and accepts submissions but doesn't yet
  forward them anywhere — wire it to your CRM/email provider.
- No test files are included yet; `tests/` is scaffolded and ready for Vitest
  + React Testing Library.
