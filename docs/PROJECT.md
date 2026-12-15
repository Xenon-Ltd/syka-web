# Syka marketing site (sykabank.com)

Next.js 16 (App Router) marketing site for Syka, payment infrastructure for African entrepreneurs.
React 19, Tailwind 4, Framer Motion, Three.js, Vitest.

## Pages
- `/` Home: institution landing page (Figma "Syka Hompage" `8984:9486`). Sections in `components/home/`; copy in `content.ts`. `/?product=` and `/?developer=` redirect (308) to `/personal`.
- `/personal` personal landing page. Also serves the `?product=` and `?developer=` views.
- `/business` business landing page (Figma `4817:14602`, redesigned Dec 2026), with its own `?product=` and `?developer=` views.
- 404 page (`app/not-found.tsx`): the Business/Merchant dark hero (navy into the purple wavy background) with a half globe (`HeroGlobe`, `framing="full"`, cropped by the section edge). It renders its own dark header; `body:has(> main[data-not-found]) > header` in `app/globals.css` hides the layout's light one. The globe is not interactive there.
- `/support` help hub. Also legal pages, cookies and data security.
- `/about` company story, payment use cases, and shared card FAQs.
- `/careers` team culture and hiring process; currently shows no open roles.
- `/coverage` supported-country directory and on-request corridor enquiries. Uses `lib/countries.ts` until approved live/on-request classifications are supplied.
- `/merchant` merchant landing page for institutions (Figma `9102:10232`). It shares its sections with `/business` (`components/business/`). Copy that differs between the two is in `components/business/variants.ts`.
- `/merchant/registration`, `/merchant/application/[token]`, `/merchant/recover`, `/merchant/download`: merchant application flow. These show no site header or footer. They moved from `/business/merchant/*`; `next.config.ts` sends 308 redirects from the old paths, so emailed status links still work.

## Done
- Personal hero: centered copy, then two example transfer cards (Ghana sender, UK recipient) in front of a grey dotted half globe (`components/hero.tsx`, `components/hero-half-globe/`).
- Navbar: a Home icon plus a Personal / Business / Merchant switch (`components/layout/audience-switch.tsx`). The icon (lucide `House`) links to `/` and is a switch segment like the others: yellow pill only when active. Developers shows on every side.
- API documentation page (`?developer=api-documentation`) built from Figma "Business Prod/API" (node `7732:19755`): cream product hero with photo, feature cards, cream "How it works" band, final CTA. Images in `public/developer/`, icons in `assets/icons/developer/`. Both buttons use `LINKS.apiDocs`. `ProductHeroShell` takes an optional `ctaLink`.
- Home page from Figma, with the logo strip, countries, CTA, FAQ and footer reused. The "One payments platform" cards use illustrations exported from Figma at 1x (`public/home/`). The Figma "Why now" section is hidden, so Home leaves it out.
- Business and Merchant share `BusinessHeroSolutions` (hero, tagline, Solutions) and `variants.ts`. Merchant keeps `PlatformShowcase`, `PricingComparison` and the institution cards (3 cards, 2 platform rows, 5 FAQ questions). Business uses its own sections from the Figma redesign: `BusinessSolutions` (split photo layout), `BusinessPlatform` (4 rows: Cross-Border, Invoicing, Bulk and recurring, Treasury), `HowToPay` (5 steps, replaces the pricing table), `TradeUseCases` (3 photo cards), plus the shared countries, CTA and 7 FAQ questions. The hero shows a floating "-$75,000.00 · Fedwire · sent" chip on the globe (Business only, desktop). Images are in `public/business/` and `assets/images/` (invoicing and bulk mockups are exported at 1x, 573x396); step icons are in `assets/icons/business/`.
- Logo strip (`components/business/companies-marquee.tsx`): Bridge, Onramp.money, Echo Money, OwlTing, WorkesAppz, Swipelux, Levl, Mural, TransFi (Figma node `9102:10094`). JS Squared, SonaQode and Mary Health were removed; their files stay in `assets/images/partners/`. Partna and Swychr were removed in Dec 2026. The Bridge, Echo Money and TransFi PNGs come from each company's own site, trimmed to the logo edge.
- Business hero globe (`components/business/globe-scene.ts`).
- Coverage reuses the Business `HeroGlobe` with a large sphere cropped at the right and bottom of the hero; it shares the animation and reduced-motion fallback.
- Company, Careers, and Coverage pages from `newpages/` and Figma. Shared layout in `components/company/`; approved card answers in `lib/card-faq.ts` also used by Virtual Cards.
- About and Careers photos come from the Figma file (`Syka Website Pages (Copy)`). Originals are 4096px. `public/company/*.jpg` holds 2x-display-size copies.

## Links and buttons
- Every destination is in `lib/site-links.ts`. `ROUTES` holds the site's pages. `LINKS` holds destinations that can be missing or switched off: sign-up, sales, store badges, API docs, merchant app builds, company and legal pages.
- Each `LINKS` entry has a default `href`, an optional `enabled: false` switch, and `whenOff`: `"disable"` (greyed button) or `"hide"` (no button). Menus and the footer always leave out links that are not live.
- The `NEXT_PUBLIC_SYKA_*` env vars still override the defaults. They are fixed at build time, so a change needs a redeploy.
- Sign-up routing: Home, Personal and Business buttons go to the mobile and web apps (`personalSignup`, `businessSignup`; `NEXT_PUBLIC_SYKA_BUSINESS_SIGNUP_URL`, disabled until set). Only the Merchant side (`merchantApply`) and the Merchant header link to `/merchant/registration`. The Home "Merchants" card links to `/merchant`.
- `LINKS.sales` defaults to the Calendly booking page (`https://calendly.com/syka_hq`). All "Book a demo", "Talk to our team" and "Contact Sales" buttons use it. `NEXT_PUBLIC_SYKA_SALES_URL` overrides it.
- Buttons take `<BusinessAction link={LINKS.x}>`; lists use `liveItems()`. `SUPPORT_EMAIL` is also defined there.
- Store badges (`components/business/store-badges.tsx`): the Apple file is Apple's official SVG; the Google file has the current Play logo. Both share one height. A badge with no store URL is not clickable but keeps full colour.
- `npm run links` prints each link's state with the local env. `tests/site-links.test.ts` checks the URL formats and that every entry is used.

## Personal hero: how it works
- `components/hero.tsx` holds the copy and layout. Text renders in the server HTML.
- `components/hero-half-globe/half-globe-transfer.tsx` places the cards and the globe. `transfer-card.tsx` is one card. The card content is an illustration, not live data, and shows no exchange rate.
- The globe is a static file, `public/personal/half-globe.svg`. `node scripts/build-half-globe.mjs` builds it from the land dots in `public/globe/dots.json`. The math is in `scripts/half-globe.mjs`; `tests/half-globe.test.ts` covers it.
- Cards rise in on load. Reduced motion: no movement (`MotionConfig reducedMotion="user"`).

- Merchant application flow follows the Syka API Guide (8 Dec 2026): `APPLICATION_SUBMITTED` (422) shows a "contact support" message, and on submit it moves to the status step. A recover 503 shows "Recovery isn't available". The status page has copy for stage `approved`/`onboarded` (download the Merchant app, with a link to `/merchant/download`) and for a rejected application. The `rejected` stage is confirmed by the guide (stage flow `submitted -> background_check -> interview -> documents -> approved -> onboarded`, `rejected` from any live stage). The public `status` values are not documented; the page keys off `stage`, `editable` and `can_submit`.
- `api-guide.md` and `api-spec.json` are copies of the backend's guide and spec. Resynced 15 Dec 2026 from the "Syka API Guide" artifact (commit 1d199b3, 8 Dec 2026) and `swagger-doc.json` on the sandbox. Do not hand-edit them. The artifact page is only a loader; the guide text is inside its script.

## Decisions
- Motion rules: Tailwind 4 `translate-*`/`scale-*` set the CSS `translate`/`scale` properties, so a transition must list `translate` or `scale`, not `transform`. Buttons get press feedback from a global `scale: 0.97` rule; a button that sets its own transition must include `scale`. CTA links get it from `BusinessAction`. Scroll reveals use `Reveal` (`components/dropdown-pages/shared.tsx`) or `lib/animation.ts` presets, with `transform` strings rather than Framer `x`/`y`. Support and legal pages have no reveals on purpose. Reduced motion keeps fades and colour changes and drops movement (`app/globals.css`).
- Header switch: only `/personal`, `/business/*` and `/merchant/*` set the side. Home (`/`) shows the pill under the Home icon, keeps the last side for its menus, and uses the Business links. All other pages keep the visitor's last side (`localStorage` key `syka-audience`, default Personal). The rule is in `lib/audience.ts`; the hook is `components/layout/use-audience.ts`. The Developers menu, product links and Get started link follow the same side.
- Cream product heroes (`.product-hero-cream`, in `app/marketing-layout.css`) paint their cream 300px above the section, so it also fills the header area. A fixed offset left a white strip at the top on the API documentation page.
- Hero uses the global light header. A dark hero was prototyped and dropped.
- The Merchant side has no product or developer pages; its menus, "Get started" and footer use the Business links.
- Switch: the active side is a yellow (#F9B004) pill, the same pill for the Home icon. Figma shows no active state. Segment widths are fixed (86/86/86px), so the pill moves by those offsets.
- `/`, `/business` and `/merchant` render the header inside their hero (`ownHeaderRoutes`), so the hero background runs behind it.
- Old Three.js phone globe and its phone screens were deleted (in git history).
- `assets/images/phone-with-frame.png` is no longer used by any code.

## Open questions
- Merchant approval order is decided: merchants install the app after approval. The download page still says "Download available soon" until builds exist.
- API page: the Figma heading reads "Pay Everything You Need To Ship Payments, Fast". "Pay" looks like a leftover; kept as in Figma until confirmed.
- API page: the hero subtext uses the shared product-hero grey (#8893A4); Figma uses #3D4756.
- Home: Figma heads the countries section "Countries We Currently Support"; the Home page shows "Supported Corridors". Site copy kept.
- Home: the final CTA ("Stop Paying The Geography Tax.") is entrepreneur copy, as in Figma. Confirm it suits institutions.
- Business FAQ: Figma has 7 questions but an answer for one ("What documents do I need?"). The FAQ hides a question with no answer, so Business shows 2 until copy arrives.
- Business: the Figma fourth institution card repeats "Rural Banks & Credit Unions". The site keeps "Corporates & Treasury Teams".
- Hero line "Over 3000 businesses in 7+ countries": Figma says "7 countries". Site copy kept.
- Home illustrations are 1x exports from Figma. Re-export at 2x for sharp screens.
- Merchant and Business lower sections show blank in a static screenshot until scrolled (reveal animations). Only Home was checked visually, plus the Merchant hero.
- Old `/` links with a hash (for example `/#how-it-works`) now land on Home, not Personal. Internal links were updated. External links need a check.
- Backend email templates may build `/business/merchant/...` links. Redirects cover them; update the templates to `/merchant/...`.
- Mobile layout of the lower `/merchant` sections is not yet checked in a real browser.
- Remove `phone-with-frame.png`?
- Hero is not yet checked on a real phone, or for LCP and bundle size.
- Figma copy differs from site copy on About, Careers and Coverage. Site copy is kept. Figma also shows a sample open role and Careers filters; the site keeps the "no open roles" state. New company pages passed build, lint, TypeScript, and route checks; browser visual QA remains pending because browser automation was unavailable.
