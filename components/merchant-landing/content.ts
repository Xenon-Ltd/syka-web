import { BadgeCheck, Building2, Network, ShieldCheck, type LucideIcon } from "lucide-react";
import { LINKS, ROUTES } from "@/lib/site-links";

// Copy for the /merchant landing page, word for word from Figma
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
  image: { src: "/merchant/bridge-building.jpg", width: 1200, height: 1120 },
};

export const howMoneyMoves = {
  heading: "One connection. Every step covered.",
  description: "From the first customer interaction to the final payout, Syka connects the journey.",
  steps: [
    { number: "01", title: "Connect", text: "A branded payments desk or API for your institution." },
    { number: "02", title: "Pay in", text: "Counter, account debit, mobile money or bank transfer." },
    { number: "03", title: "Settle", text: "Regulated partners, with USDC as an internal settlement leg." },
    { number: "04", title: "Pay out", text: "African currencies, or CAD, USD, GBP, EUR, AUD, CNY and AED." },
    { number: "05", title: "Monitor", text: "Verification, screening and monitoring on every payment." },
  ],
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
      href: ROUTES.home,
      image: { src: "/merchant/institution-individuals.jpg", width: 781, height: 618 },
    },
    {
      title: "Businesses",
      text: "For importers, exporters, SMEs and freelancers.",
      href: ROUTES.business,
      image: { src: "/merchant/institution-businesses.jpg", width: 772, height: 624 },
    },
    {
      title: "Merchants",
      text: "For rural banks, MFIs, credit unions, forex bureaus and fintechs.",
      href: ROUTES.merchantRegistration,
      image: { src: "/merchant/institution-merchants.jpg", width: 792, height: 624 },
    },
  ],
};

export type WhyNowCard = { title: string; text: string; Icon: LucideIcon };

export const whyNow: { heading: string; accent: string; description: string; cards: WhyNowCard[] } = {
  heading: "The rails have matured.",
  accent: "It’s time to bring everyone along.",
  description:
    "Syka is the infrastructure layer financial institutions across Africa trust to offer fast, affordable cross-border payments.",
  // Figma leaves the lower half of each card empty; the icons fill it until illustrations are supplied.
  cards: [
    {
      title: "Settlement has changed",
      text: "Licenses, policy engines, and audit controls built for banks and regulated enterprises.",
      Icon: BadgeCheck,
    },
    {
      title: "Intra-African rails are growing",
      text: "Deep liquidity and smart routing for clean, scalable execution.",
      Icon: Network,
    },
    {
      title: "Distribution is our moat",
      text: "Secure custody with configurable permissions, wallet controls, and risk management guardrails.",
      Icon: ShieldCheck,
    },
    {
      title: "Built for small institutions",
      text: "Transaction monitoring, programmable restrictions, and global policy enforcement across every flow.",
      Icon: Building2,
    },
  ],
};
