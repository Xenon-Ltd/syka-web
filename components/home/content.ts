import { LINKS, ROUTES } from "@/lib/site-links";

// Copy for the home (/) landing page, word for word from Figma
// (Syka Website Pages (Copy), node 8984:9486).

export const hero = {
  heading: "Cross-border payment rails for the institutions Africa banks with",
  description:
    "Rural banks, microfinance institutions and credit unions send and receive payments within Africa and worldwide, under their own brand.",
  primaryAction: { label: "Talk to our team", link: LINKS.sales },
  secondaryAction: { label: "See how it works", href: "#how-it-works" },
  payment: { amount: "−$75,000.00", rail: "Fedwire", status: "sent" },
};

export const bridge = {
  heading: "One integration to pay and receive, within Africa and worldwide.",
  description:
    "Syka brings the payment infrastructure behind your institution, so your customers can go further without going elsewhere.",
  image: { src: "/home/bridge-building.jpg", width: 1200, height: 1120 },
};

export type Capability = {
  title: string;
  text: string;
  image: { src: string; width: number; height: number; alt: string };
};

// Figma node 9173:10908. The illustrations are exported from Figma at 1x.
export const productOverview = {
  headingLines: ["One payments platform.", "For all your finance."],
  description:
    "Run local collections, cross-border payments, accounts and cards with compliance and controls built in.",
  action: { label: "Talk to our team", link: LINKS.sales },
  featured: [
    {
      title: "Payments under your brand",
      text: "Put your name on the payments desk and receipts, with a white-label option.",
      image: { src: "/home/payments-under-your-brand.png", width: 520, height: 285, alt: "A transaction approvals screen with a branded payment receipt on top" },
    },
    {
      title: "Send and receive across borders",
      text: "Move money within Africa and to and from international markets.",
      image: { src: "/home/send-and-receive.png", width: 520, height: 285, alt: "A payment of GHS 5,000.00 from Accra, received as GBP 300.00 in London" },
    },
  ] satisfies Capability[],
  tools: [
    {
      title: "Collect payments locally",
      text: "Get money from abroad in your virtual or local account.",
      image: { src: "/home/local-collections.png", width: 326, height: 222, alt: "An account balance of ₵11,247.00 with Add, Send and Convert buttons" },
    },
    {
      title: "Offer accounts and cards",
      text: "Give customers virtual accounts and virtual cards through partners.",
      image: { src: "/home/accounts-and-cards.png", width: 326, height: 222, alt: "A partner-issued virtual account and a virtual card" },
    },
    {
      title: "Stay in control",
      text: "Maker-checker approvals, reconciliation and audit trail",
      image: { src: "/home/reports-and-controls.png", width: 339, height: 224, alt: "A transaction summary of GH₵532,500 with review categories" },
    },
  ] satisfies Capability[],
  compliance: {
    title: "Compliance built in",
    text: "Use Sumsub for verification and screening, plus built-in monitoring and reporting.",
    image: "/home/compliance.png",
  },
};

export const howMoneyMoves = {
  heading: "One connection. Every step covered.",
  description: "From the first customer interaction to the final payout, Syka connects the journey.",
  // Icons are the Figma exports (white strokes, 32px), shown on a blue circle.
  steps: [
    { number: "01", title: "Connect", text: "A branded payments desk or API for your institution.", icon: "/home/steps/connect.svg" },
    { number: "02", title: "Pay in", text: "Counter, account debit, mobile money or bank transfer.", icon: "/home/steps/pay-in.svg" },
    { number: "03", title: "Settle", text: "Regulated partners, with USDC as an internal settlement leg.", icon: "/home/steps/settle.svg" },
    { number: "04", title: "Pay out", text: "African currencies, or CAD, USD, GBP, EUR, AUD, CNY and AED.", icon: "/home/steps/pay-out.svg" },
    { number: "05", title: "Monitor", text: "Verification, screening and monitoring on every payment.", icon: "/home/steps/monitor.svg" },
  ],
  action: { label: "Talk to our team", link: LINKS.sales },
};

export type Institution = {
  title: string;
  text: string;
  href: string;
  image: { src: string; width: number; height: number };
};

export const institutions: { heading: string; items: Institution[] } = {
  heading: "For Every Institution That Moves Money",
  items: [
    {
      title: "Individuals",
      text: "For students and families. Global payments, directly in your hands.",
      href: ROUTES.personal,
      image: { src: "/home/institution-individuals.jpg", width: 781, height: 618 },
    },
    {
      title: "Businesses",
      text: "For importers, exporters, SMEs and freelancers.",
      href: ROUTES.business,
      image: { src: "/home/institution-businesses.jpg", width: 772, height: 624 },
    },
    {
      title: "Merchants",
      text: "For rural banks, MFIs, credit unions, forex bureaus and fintechs.",
      href: ROUTES.merchant,
      image: { src: "/home/institution-merchants.jpg", width: 792, height: 624 },
    },
  ],
};
