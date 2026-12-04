# Syka marketing site (sykabank.com)

Next.js 16 (App Router) marketing site for Syka, payment infrastructure for African entrepreneurs.
React 19, Tailwind 4, Framer Motion, Three.js, Vitest.

## Pages
- `/` personal landing page. The same path also serves `?product=` and `?developer=` views.
- `/business` business landing page, with its own `?product=` and `?developer=` views.
- `/support` help hub. Also legal pages, cookies and data security.
- `/about` company story, payment use cases, and shared card FAQs.
- `/careers` team culture and hiring process; currently shows no open roles.
- `/coverage` supported-country directory and on-request corridor enquiries. Uses `lib/countries.ts` until approved live/on-request classifications are supplied.
- `/merchant` merchant landing page for institutions (Figma `8984:9486` in `Syka Website Pages (Copy)`). Sections in `components/merchant-landing/`; copy in `content.ts`.
- `/merchant/registration`, `/merchant/application/[token]`, `/merchant/recover`, `/merchant/download`: merchant application flow. These show no site header or footer. They moved from `/business/merchant/*`; `next.config.ts` sends 308 redirects from the old paths, so emailed status links still work.

## Done
- Personal hero: centered copy, then two example transfer cards (Ghana sender, UK recipient) in front of a grey dotted half globe (`components/hero.tsx`, `components/hero-half-globe/`).
- Navbar: a Personal / Business / Merchant switch; the Personal segment holds the yellow home icon (`components/layout/audience-switch.tsx`). Developers shows on every side.
- API documentation page (`?developer=api-documentation`) built from Figma "Business Prod/API" (node `7732:19755`): cream product hero with photo, feature cards, cream "How it works" band, final CTA. Images in `public/developer/`, icons in `assets/icons/developer/`. Both buttons use `LINKS.apiDocs`. `ProductHeroShell` takes an optional `ctaLink`.
- Merchant landing page from Figma, with the logo strip, countries, CTA, FAQ and footer reused.
- Business hero globe (`components/business/globe-scene.ts`).
- Coverage reuses the Business `HeroGlobe` with a large sphere cropped at the right and bottom of the hero; it shares the animation and reduced-motion fallback.
- Company, Careers, and Coverage pages from `newpages/` and Figma. Shared layout in `components/company/`; approved card answers in `lib/card-faq.ts` also used by Virtual Cards.
- About and Careers photos come from the Figma file (`Syka Website Pages (Copy)`). Originals are 4096px. `public/company/*.jpg` holds 2x-display-size copies.

## Links and buttons
- Every destination is in `lib/site-links.ts`. `ROUTES` holds the site's pages. `LINKS` holds destinations that can be missing or switched off: sign-up, sales, store badges, API docs, merchant app builds, company and legal pages.
- Each `LINKS` entry has a default `href`, an optional `enabled: false` switch, and `whenOff`: `"disable"` (greyed button) or `"hide"` (no button). Menus and the footer always leave out links that are not live.
- The `NEXT_PUBLIC_SYKA_*` env vars still override the defaults. They are fixed at build time, so a change needs a redeploy.
- Buttons take `<BusinessAction link={LINKS.x}>`; lists use `liveItems()`. `SUPPORT_EMAIL` is also defined there.
- `npm run links` prints each link's state with the local env. `tests/site-links.test.ts` checks the URL formats and that every entry is used.

## Personal hero: how it works
- `components/hero.tsx` holds the copy and layout. Text renders in the server HTML.
- `components/hero-half-globe/half-globe-transfer.tsx` places the cards and the globe. `transfer-card.tsx` is one card. The card content is an illustration, not live data, and shows no exchange rate.
- The globe is a static file, `public/personal/half-globe.svg`. `node scripts/build-half-globe.mjs` builds it from the land dots in `public/globe/dots.json`. The math is in `scripts/half-globe.mjs`; `tests/half-globe.test.ts` covers it.
- Cards rise in on load. Reduced motion: no movement (`MotionConfig reducedMotion="user"`).

## Decisions
- Motion rules: Tailwind 4 `translate-*`/`scale-*` set the CSS `translate`/`scale` properties, so a transition must list `translate` or `scale`, not `transform`. Buttons get press feedback from a global `scale: 0.97` rule; a button that sets its own transition must include `scale`. CTA links get it from `BusinessAction`. Scroll reveals use `Reveal` (`components/dropdown-pages/shared.tsx`) or `lib/animation.ts` presets, with `transform` strings rather than Framer `x`/`y`. Support and legal pages have no reveals on purpose. Reduced motion keeps fades and colour changes and drops movement (`app/globals.css`).
- Header Personal/Business/Merchant switch: only `/` (Personal), `/business/*` (Business) and `/merchant/*` (Merchant) set the side. All other pages keep the visitor's last side (`localStorage` key `syka-audience`, default Personal). The rule is in `lib/audience.ts`; the hook is `components/layout/use-audience.ts`. The Developers menu, product links and Get started link follow the same side.
- Hero uses the global light header. A dark hero was prototyped and dropped.
- The Merchant side has no product or developer pages; its menus, "Get started" and footer use the Business links.
- Switch: the home icon sits inside the Personal segment and keeps the Figma yellow, so the active side is a white pill. Figma shows no active state. Segment widths are fixed (124/86/86px), so the pill moves by those offsets.
- `/merchant` renders the header inside its hero (`ownHeaderRoutes`), so the hero gradient runs behind it.
- Merchant "Why now" cards: Figma leaves an empty area. A large lucide icon, with no background or border, runs into the lower right corner and the card edge crops it. It stays until illustrations arrive.
- Old Three.js phone globe and its phone screens were deleted (in git history).
- `assets/images/phone-with-frame.png` is no longer used by any code.

## Open questions
- API page: the Figma heading reads "Pay Everything You Need To Ship Payments, Fast". "Pay" looks like a leftover; kept as in Figma until confirmed.
- API page: the hero subtext uses the shared product-hero grey (#8893A4); Figma uses #3D4756.
- `/merchant`: Figma heads the countries section "Countries We Currently Support"; the shared component says "Supported Corridors". Site copy kept.
- `/merchant`: the final CTA ("Stop Paying The Geography Tax." with store badges) is entrepreneur copy, as in Figma. Confirm it suits institutions.
- Backend email templates may build `/business/merchant/...` links. Redirects cover them; update the templates to `/merchant/...`.
- Mobile layout of the lower `/merchant` sections is not yet checked in a real browser.
- Remove `phone-with-frame.png`?
- Hero is not yet checked on a real phone, or for LCP and bundle size.
- Figma copy differs from site copy on About, Careers and Coverage. Site copy is kept. Figma also shows a sample open role and Careers filters; the site keeps the "no open roles" state. New company pages passed build, lint, TypeScript, and route checks; browser visual QA remains pending because browser automation was unavailable.
