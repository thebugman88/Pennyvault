import type { RewardCategory } from './validationConstants.ts';

export interface SyntheticTestCardTemplate {
  id: string;
  merchant: string;
  testLabel: string;
  balanceCents: number;
  category: RewardCategory;
}

export interface UpcomingRewardOption {
  id: string;
  brand: string;
  title: string;
  category: RewardCategory;
  pointsCost: number;
  dollarValueCents: number;
  accentTone: 'copper' | 'emerald' | 'bronze';
  summary: string;
}

export const SYNTHETIC_TEST_MERCHANTS = [
  'Northstar Coffee (Test)',
  'Metro Market (Test)',
  'Beacon Books (Test)',
  'Summit Gear (Test)',
  'Harbor Cinema (Test)',
  'Civic Transit Card (Test)',
  'Cedar Pharmacy (Test)',
  'Aurora Music (Test)',
] as const;

export const SYNTHETIC_TEST_PRESETS: SyntheticTestCardTemplate[] = [
  {
    id: 'syn-01',
    merchant: 'Northstar Coffee (Test)',
    testLabel: 'SYNTH-4812',
    balanceCents: 147,
    category: 'dining',
  },
  {
    id: 'syn-02',
    merchant: 'Metro Market (Test)',
    testLabel: 'SYNTH-9021',
    balanceCents: 189,
    category: 'retail',
  },
  {
    id: 'syn-03',
    merchant: 'Beacon Books (Test)',
    testLabel: 'SYNTH-3318',
    balanceCents: 64,
    category: 'digital',
  },
  {
    id: 'syn-04',
    merchant: 'Summit Gear (Test)',
    testLabel: 'SYNTH-7740',
    balanceCents: 195,
    category: 'retail',
  },
  {
    id: 'syn-05',
    merchant: 'Harbor Cinema (Test)',
    testLabel: 'SYNTH-2104',
    balanceCents: 112,
    category: 'digital',
  },
  {
    id: 'syn-06',
    merchant: 'Civic Transit Card (Test)',
    testLabel: 'SYNTH-5583',
    balanceCents: 85,
    category: 'retail',
  },
  {
    id: 'syn-07',
    merchant: 'Cedar Pharmacy (Test)',
    testLabel: 'SYNTH-6419',
    balanceCents: 173,
    category: 'retail',
  },
  {
    id: 'syn-08',
    merchant: 'Aurora Music (Test)',
    testLabel: 'SYNTH-8190',
    balanceCents: 42,
    category: 'digital',
  },
  {
    id: 'syn-09',
    merchant: 'Northstar Coffee (Test)',
    testLabel: 'SYNTH-1054',
    balanceCents: 128,
    category: 'dining',
  },
  {
    id: 'syn-10',
    merchant: 'Metro Market (Test)',
    testLabel: 'SYNTH-3962',
    balanceCents: 160,
    category: 'retail',
  },
];

export const UPCOMING_REWARDS: UpcomingRewardOption[] = [
  {
    id: 'rew-coffee-5',
    brand: 'Northstar Coffee',
    title: '$5.00 Digital Coffee Credit',
    category: 'dining',
    pointsCost: 500,
    dollarValueCents: 500,
    accentTone: 'copper',
    summary: 'Redeemable digital voucher for coffee and bakery orders.',
  },
  {
    id: 'rew-market-10',
    brand: 'Metro Market',
    title: '$10.00 Everyday Grocery Card',
    category: 'retail',
    pointsCost: 1000,
    dollarValueCents: 1000,
    accentTone: 'emerald',
    summary: 'Digital store credit usable online and at checkout.',
  },
  {
    id: 'rew-digital-10',
    brand: 'Aurora Digital',
    title: '$10.00 Media & App Store Pass',
    category: 'digital',
    pointsCost: 1000,
    dollarValueCents: 1000,
    accentTone: 'bronze',
    summary: 'Apply toward apps, books, streaming, or cloud storage.',
  },
  {
    id: 'rew-retail-25',
    brand: 'Summit Retail Network',
    title: '$25.00 Multi-Brand Digital Card',
    category: 'retail',
    pointsCost: 2500,
    dollarValueCents: 2500,
    accentTone: 'copper',
    summary: 'Consolidated reward card across partner retail merchants.',
  },
  {
    id: 'rew-charity-2',
    brand: 'Community Micro-Grant',
    title: '$2.00 Direct Neighborhood Aid',
    category: 'charity',
    pointsCost: 200,
    dollarValueCents: 200,
    accentTone: 'emerald',
    summary: 'Donate leftover micro-balances directly to local food banks.',
  },
  {
    id: 'rew-dining-15',
    brand: 'Harbor Dining Group',
    title: '$15.00 Dining E-Gift Card',
    category: 'dining',
    pointsCost: 1500,
    dollarValueCents: 1500,
    accentTone: 'bronze',
    summary: 'Digital dining voucher accepted across partner cafes.',
  },
];
