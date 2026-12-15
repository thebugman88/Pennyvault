import { SYNTHETIC_TEST_PRESETS } from './syntheticCatalog';

export interface InfoSectionItem {
  heading: string;
  body: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface RoadmapMilestone {
  phase: string;
  title: string;
  statusLabel: string;
  summary: string;
}

export const ABOUT_SECTIONS: InfoSectionItem[] = [
  {
    heading: 'Why PennyVault Exists',
    body: 'Millions of retail, coffee, and digital gift cards are discarded every year once their remaining balance drops to $2.00 or less. Most merchants make spending a $0.47 or $1.25 remnant inconvenient, leaving value trapped on plastic or in old emails.',
  },
  {
    heading: 'Micro-Balance Recovery Focus',
    body: 'PennyVault is designed specifically for leftover gift card balances between $0.01 and $2.00 per card. By pooling tiny balances across individual or bulk batches, PennyVault aims to make sub-$2.00 recovery practical and transparent.',
  },
  {
    heading: 'Current Development Stage',
    body: 'PennyVault is currently in active pre-launch development (Phase 3 Trusted Backend & Sandbox). All trade-in workflows use synthetic test cards only. Real gift card credentials are not collected, live merchant balances are not verified, and real reward payouts are not yet active.',
  },
];

export const HOW_IT_WORKS_STEPS: InfoSectionItem[] = [
  {
    heading: '1. Select Eligible Balances ($0.01 – $2.00)',
    body: 'Every submitted card must have a remaining balance of $2.00 or less (1 to 200 cents). During the current development phase, only synthetic placeholder cards from our sandbox catalog or custom synthetic labels are accepted.',
  },
  {
    heading: '2. Choose Individual or Bulk Trade-In Tiers',
    body: 'Submit 1 to 4 cards for a 70% recovery rate, 5 to 9 cards for 75%, or 10 to 25 cards in a single bulk batch for 80%. PennyVault retains the remaining share before operating expenses.',
  },
  {
    heading: '3. Verification Queue & Points Ledger',
    body: 'Submitted synthetic batches start in pending status while unit economics and rules checks validate the breakdown. Once approved by a verified administrator in the sandbox console, Penny Points credit to your immutable Points Ledger at 100 Penny Points per $1.00.',
  },
  {
    heading: '4. Upcoming Digital Reward Redemption',
    body: 'In a future production phase—once authorized merchant agreements and payment compliance controls are complete—available Penny Points will be redeemable toward digital gift card rewards.',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Can I submit a real gift card right now?',
    answer:
      'No. PennyVault is in an early development sandbox phase. Do not enter real gift card numbers, PINs, or payment details. Only synthetic test cards are permitted.',
  },
  {
    question: 'Why is there a $2.00 maximum per card?',
    answer:
      'PennyVault focuses exclusively on rescuing micro-balances ($0.01 to $2.00) that traditional resale marketplaces reject due to minimum balance thresholds.',
  },
  {
    question: 'How are Penny Points calculated?',
    answer:
      '100 Penny Points equal $1.00 in reward value (1 Penny Point equals $0.01). Your total gross balance in cents is multiplied by your batch tier rate (70%, 75%, or 80%) and rounded to the nearest whole point.',
  },
  {
    question: 'Does PennyVault have live partnerships with retail brands listed in the sandbox?',
    answer:
      'No. All merchants listed in the synthetic test catalog are placeholder examples for testing workflows and unit economics only. No live brand partnerships or API integrations are active.',
  },
  {
    question: 'How is my account protected?',
    answer:
      'Accounts require Google Sign-In with verified email status. Firestore security rules enforce strict ownership checks, custom-claim administrator verification, immutable ledger entries, and per-user daily submission limits.',
  },
  {
    question: 'Are the legal and policy pages final?',
    answer:
      'No. All legal and policy pages published on PennyVault right now are clearly labeled DRAFT and must undergo formal legal counsel review prior to public commercial launch.',
  },
];

export const PENNY_POINTS_SECTIONS: InfoSectionItem[] = [
  {
    heading: 'Fixed 100:1 Valuation',
    body: '100 Penny Points equal $1.00 in future digital reward value, making every 1 Penny Point worth $0.01. There are no confusing variable point multipliers or hidden point decay rules.',
  },
  {
    heading: 'Pending vs. Available Balances',
    body: 'When you submit a synthetic batch, points initially appear as Pending Points while awaiting review. Once approved, they move to Available Penny Points and generate a corresponding ledger record.',
  },
  {
    heading: 'Transparent Platform Share',
    body: 'Depending on batch size (70% for 1–4 cards, 75% for 5–9 cards, 80% for 10+ cards), PennyVault retains the remaining 20%–30% share before operating expenses, merchant clearing costs, and payment fees.',
  },
];

export const SECURITY_TRUST_SECTIONS: InfoSectionItem[] = [
  {
    heading: 'Verified Google Authentication & Custom Claims',
    body: 'PennyVault uses Firebase Authentication with verified Google accounts. Administrator permissions are strictly controlled via Firebase Auth custom claims and a restricted server-managed admin registry—never via client-editable user roles.',
  },
  {
    heading: 'Server-Enforced Firestore Rules',
    body: 'Every write to Firestore is validated against strict type, field-allowlist, balance-cap ($2.00), tier-rate, and integer rounding bounds. Users cannot self-approve submissions, alter point balances, or read other users’ records.',
  },
  {
    heading: 'Zero Real Financial Data Collection',
    body: 'During pre-launch development, the trade-in workflow blocks real credential expectations and operates solely on synthetic labels to prevent premature exposure of sensitive payment instruments.',
  },
  {
    heading: 'Quota & Cost Protection Controls',
    body: 'Daily submission caps, cooldown throttling, paginated admin queries, and App Check integration hooks protect platform availability and prevent automated abuse.',
  },
];

export const ROADMAP_MILESTONES: RoadmapMilestone[] = [
  {
    phase: 'Phase 1 · Complete',
    title: 'Core Foundation & Synthetic Trade-In',
    statusLabel: 'Implemented (Synthetic Sandbox)',
    summary:
      'Landing experience, Google Sign-In, user dashboard, interactive calculator, individual/bulk synthetic trade-ins, rewards preview, and admin review queue.',
  },
  {
    phase: 'Phase 2 · Complete',
    title: 'Documentation, Security Hardening, SEO & Legal Drafts',
    statusLabel: 'Implemented',
    summary:
      'Custom-claim admin security rules, transaction ledger, policy consent logging, cost protection throttling, SEO routing/sitemap, public info pages, and 14 draft policy documents.',
  },
  {
    phase: 'Phase 3 · Active',
    title: 'Trusted Backend, Financial Ledger & Security Enforcement',
    statusLabel: 'Current Release',
    summary:
      'Versioned Express /api/v1 gateway, Firebase Admin SDK verification, 14-state atomic lifecycle engine, double-entry ledger, fractional remainder accounting, rate limiting, audit trails, and sandbox deployment infrastructure.',
  },
  {
    phase: 'Phase 4 · Future',
    title: 'Authorized Merchant Integrations & Live Redemption',
    statusLabel: 'Future Launch',
    summary:
      'Live micro-balance processing with authorized partners, real-time fraud screening, and live digital reward fulfillment.',
  },
];

export const SYNTHETIC_SUPPORTED_CATEGORIES = SYNTHETIC_TEST_PRESETS;
