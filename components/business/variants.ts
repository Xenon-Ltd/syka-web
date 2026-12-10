import { LINKS, type SiteLink } from "@/lib/site-links";

// Copy that differs between the Business page (Figma 4817:14602) and the
// Merchant page (Figma 9102:10232). Both pages share the same sections.

export type BusinessVariant = "business" | "merchant";

export type Institution = { title: string; body: string };
export type FaqItem = { question: string; answer: string };

type VariantContent = {
  hero: {
    flagsLine: string;
    heading: string;
    /** The last word of the heading, shown in sky blue. */
    headingAccent?: string;
    description: string;
    primary: { label: string; link: SiteLink };
  };
  tagline: { before: string; accent: string; after: string };
  institutions: Institution[];
  platform: { title: string; body: string; button: string };
  kyc: { title: string; body: string; button: string };
  ctaHeading: string;
  faq: FaqItem[];
};

const RURAL_BANKS: Institution = {
  title: "Rural Banks & Credit Unions",
  body: "Offer your customers fast, affordable cross-border payments without building the infrastructure yourself. Syka's merchant platform integrates directly into your operations. Your tellers process transactions, we handle everything underneath.",
};
const FINTECHS: Institution = {
  title: "Fintechs & Payment Companies",
  body: "Power your cross-border product with Syka's API and settlement infrastructure. White-label our platform or build on top of our rails. Launch faster, stay compliant, and scale without limits.",
};
const FX_OPERATORS: Institution = {
  title: "FX Operators & Exchange Bureaus",
  body: "Licensed FX operators use Syka's merchant platform to digitize client transactions, automate settlement workflows, and access competitive stablecoin-powered rates, without changing how they serve their clients.",
};
const CORPORATES: Institution = {
  title: "Corporates & Treasury Teams",
  body: "Institutions moving money across borders use Syka to consolidate payouts, manage multi-currency balances, and earn yield on idle funds, all from a single platform.",
};

const REAL_BANK_ACCOUNT: FaqItem = {
  question: "Is this a real bank account?",
  answer: "It functions as one for receiving purposes — your business is issued genuine account details in its own name, held through our regulated banking partners.",
};

export const VARIANT_CONTENT: Record<BusinessVariant, VariantContent> = {
  business: {
    hero: {
      flagsLine: "Over 3000 businesses in 7+ countries use SYKA",
      heading: "Send and receive money across borders, without the hassle.",
      description:
        "Syka Business helps African businesses pay suppliers, receive from clients and manage money in USD, GBP and EUR, with the fee and exchange rate shown before you confirm.",
      primary: { label: "Open a business account", link: LINKS.businessSignup },
    },
    tagline: { before: "Financial Technology Company ", accent: "Trusted", after: " By African Businesses" },
    institutions: [RURAL_BANKS, FINTECHS, FX_OPERATORS, CORPORATES],
    platform: {
      title: "Syka Merchant Platform",
      body: "The Syka Merchant Platform is a desktop application for banks, FinTech's, and FX operators. Your team processes cross-border transactions for clients directly from the platform. We handle the rest: conversion, settlement, payout, and confirmation.",
      button: "Book a Demo",
    },
    kyc: {
      title: "KYC and Compliance Infrastructure",
      body: "Syka takes on the compliance burden so your institution does not have to. Every merchant and end customer onboarded through the Syka platform is subject to Syka's full KYC and AML process, powered by best-in-class identity verification and sanctions screening technology.",
      button: "Talk to Our Compliance Team",
    },
    ctaHeading: "Move Money Like The Global Business You Are",
    // Figma gives an answer for one question only. A question without an answer stays hidden.
    faq: [
      { question: "Who can open a Syka Business account?", answer: "" },
      REAL_BANK_ACCOUNT,
      {
        question: "What documents do I need?",
        answer:
          "Your business registration certificate, details of owners holding 25% or more, ID for directors and signatories, and proof of address. We may ask for invoices for larger payments.",
      },
      { question: "How long do payments take?", answer: "" },
      { question: "Is Syka a bank?", answer: "" },
      { question: "Do I need to use crypto?", answer: "" },
      { question: "Can I get an invoice for each payment?", answer: "" },
    ],
  },
  merchant: {
    hero: {
      flagsLine: "Over 3000 businesses in 7+ countries use SYKA",
      heading: "The Payment Infrastructure Built For Emerging",
      headingAccent: "Markets",
      description:
        "Trusted by financial institutions across Africa and the Caribbean. Built on stablecoin rails. Backed by enterprise-grade compliance.",
      primary: { label: "Get started for free", link: LINKS.businessSignup },
    },
    tagline: { before: "Cross-Border Payments For The ", accent: "Institutions", after: " Africa Banks With" },
    institutions: [RURAL_BANKS, FINTECHS, FX_OPERATORS],
    platform: {
      title: "The Syka Merchant Platform for banks, FinTech's, and FX operators.",
      body: "Move from transaction to confirmation 90% faster. Less time managing cross-border payments. More time serving clients and growing your business.",
      button: "Book a Demo",
    },
    kyc: {
      title: "Takes on the compliance burden of your institution",
      body: "Syka verifies every merchant and customer with full KYC and AML checks, including identity verification and sanctions screening.",
      button: "Talk to Our Compliance Team",
    },
    ctaHeading: "Ready To Bring World-Class Payment Infrastructure To Your Institution?",
    faq: [
      REAL_BANK_ACCOUNT,
      {
        question: "How long does it take to open an account?",
        answer: "Most verified businesses are approved and issued account details within two working days.",
      },
      {
        question: "Can I receive payments in more than one currency?",
        answer: "Yes. Enable US dollar, British pound, and euro accounts individually, each with its own dedicated details.",
      },
      {
        question: "What happens to the money once it arrives?",
        answer: "It lands in your Syka balance, where you can hold it, convert it to another currency, or pay it out.",
      },
      {
        question: "Do my clients need to do anything unusual to pay me?",
        answer: "No. From their side, it is an ordinary domestic payment to a local account.",
      },
    ],
  },
};
