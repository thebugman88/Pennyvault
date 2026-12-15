import { AppView, LegalPolicyKey } from '../types/pennyvault';

export interface RouteSeoMetadata {
  path: string;
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  ogType: 'website' | 'article';
  jsonLdType: 'WebApplication' | 'FAQPage' | 'WebPage';
}

export const PUBLIC_SITEMAP_PATHS: string[] = [
  '/',
  '/about',
  '/how-it-works',
  '/calculator',
  '/trade-in',
  '/rewards',
  '/supported-cards',
  '/penny-points',
  '/security-trust',
  '/faq',
  '/coming-soon',
  '/contact',
  '/legal/terms-of-service',
  '/legal/privacy-policy',
  '/legal/cookie-policy',
  '/legal/acceptable-use',
  '/legal/gift-card-submission',
  '/legal/ownership-declaration',
  '/legal/fraud-prevention',
  '/legal/rewards-redemption',
  '/legal/refund-reversal',
  '/legal/dispute-resolution',
  '/legal/account-deletion',
  '/legal/data-retention',
  '/legal/electronic-signature',
  '/legal/accessibility',
];

export const PRIVATE_NOINDEX_PATHS: string[] = ['/dashboard', '/profile', '/admin'];

const LEGAL_TITLES: Record<LegalPolicyKey, string> = {
  'terms-of-service': 'Terms of Service (Draft)',
  'privacy-policy': 'Privacy Policy (Draft)',
  'cookie-policy': 'Cookie Policy (Draft)',
  'acceptable-use': 'Acceptable Use Policy (Draft)',
  'gift-card-submission': 'Gift Card Submission Policy (Draft)',
  'ownership-declaration': 'Ownership Declaration (Draft)',
  'fraud-prevention': 'Fraud Prevention Policy (Draft)',
  'rewards-redemption': 'Rewards and Redemption Policy (Draft)',
  'refund-reversal': 'Refund and Reversal Policy (Draft)',
  'dispute-resolution': 'Dispute Resolution Policy (Draft)',
  'account-deletion': 'Account Deletion Policy (Draft)',
  'data-retention': 'Data Retention Policy (Draft)',
  'electronic-signature': 'Electronic Signature Agreement (Draft)',
  accessibility: 'Accessibility Statement (Draft)',
};

const ROUTE_SEO_MAP: Record<Exclude<AppView, 'legal'>, RouteSeoMetadata> = {
  landing: {
    path: '/',
    title: 'PennyVault — Micro-Balance Gift Card Recovery & Rewards Platform',
    description:
      'Turn unused gift card balances and leftover small gift card balances of $2.00 or less into Penny Points. Explore tiered 70%–80% recovery rates and bulk trade-in previews.',
    robots: 'index, follow',
    ogType: 'website',
    jsonLdType: 'WebApplication',
  },
  about: {
    path: '/about',
    title: 'About PennyVault — Mission & Micro-Balance Gift Card Recycling',
    description:
      'Learn why PennyVault was created to rescue small gift card balances of $2.00 or less and preview our development roadmap.',
    robots: 'index, follow',
    ogType: 'article',
    jsonLdType: 'WebPage',
  },
  'how-it-works': {
    path: '/how-it-works',
    title: 'How PennyVault Works — Tiered Recovery & Bulk Gift Card Trade-Ins',
    description:
      'Understand how individual and bulk micro-balance gift card submissions convert leftover balances of $2.00 or less into Penny Points at 70%, 75%, or 80%.',
    robots: 'index, follow',
    ogType: 'article',
    jsonLdType: 'WebPage',
  },
  faq: {
    path: '/faq',
    title: 'Frequently Asked Questions — PennyVault',
    description:
      'Answers about eligible $2.00 micro-balance gift cards, synthetic sandbox testing, Penny Points valuation, security controls, and launch timeline.',
    robots: 'index, follow',
    ogType: 'article',
    jsonLdType: 'FAQPage',
  },
  contact: {
    path: '/contact',
    title: 'Contact & Support — PennyVault',
    description:
      'Reach the PennyVault team for prototype feedback, security questions, privacy requests, or support inquiries.',
    robots: 'index, follow',
    ogType: 'website',
    jsonLdType: 'WebPage',
  },
  'supported-cards': {
    path: '/supported-cards',
    title: 'Supported Gift Cards (Synthetic Catalog) — PennyVault',
    description:
      'Explore synthetic test gift card categories supported in the PennyVault sandbox. No live merchant partnerships or real card ingestion are active yet.',
    robots: 'index, follow',
    ogType: 'article',
    jsonLdType: 'WebPage',
  },
  'penny-points': {
    path: '/penny-points',
    title: 'Penny Points Explained — 100 Points Equals $1.00 Reward Value',
    description:
      'See how Penny Points are calculated from leftover gift card balances, pending vs. available states, and upcoming digital gift card rewards.',
    robots: 'index, follow',
    ogType: 'article',
    jsonLdType: 'WebPage',
  },
  'security-trust': {
    path: '/security-trust',
    title: 'Security & Trust — PennyVault Data Protection & Firestore Guardrails',
    description:
      'Inspect PennyVault security architecture: verified Google Sign-In, strict Firestore access rules, synthetic-only sandboxing, and cost controls.',
    robots: 'index, follow',
    ogType: 'article',
    jsonLdType: 'WebPage',
  },
  'coming-soon': {
    path: '/coming-soon',
    title: 'Coming Soon — PennyVault Roadmap & Upcoming Features',
    description:
      'Preview upcoming PennyVault milestones including merchant verification partners, reward fulfillment, and mobile enhancements.',
    robots: 'index, follow',
    ogType: 'article',
    jsonLdType: 'WebPage',
  },
  calculator: {
    path: '/calculator',
    title: 'Micro-Balance Reward Calculator — Estimate Penny Points | PennyVault',
    description:
      'Calculate estimated Penny Points and recovery rates (70%, 75%, or 80%) for single or bulk gift card balances up to $2.00 per card.',
    robots: 'index, follow',
    ogType: 'website',
    jsonLdType: 'WebApplication',
  },
  'trade-in': {
    path: '/trade-in',
    title: 'Synthetic Trade-In Sandbox — Test Individual & Bulk Submissions | PennyVault',
    description:
      'Test PennyVault individual and bulk gift card trade-in workflows using synthetic placeholder cards of $2.00 or less.',
    robots: 'index, follow',
    ogType: 'website',
    jsonLdType: 'WebApplication',
  },
  rewards: {
    path: '/rewards',
    title: 'Upcoming Digital Rewards Preview — PennyVault',
    description:
      'Preview upcoming gift card rewards and point thresholds planned for future PennyVault releases.',
    robots: 'index, follow',
    ogType: 'website',
    jsonLdType: 'WebPage',
  },
  dashboard: {
    path: '/dashboard',
    title: 'Account Vault Dashboard — PennyVault',
    description: 'Private PennyVault user dashboard.',
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLdType: 'WebPage',
  },
  profile: {
    path: '/profile',
    title: 'Account Settings — PennyVault',
    description: 'Private PennyVault user profile and account preferences.',
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLdType: 'WebPage',
  },
  admin: {
    path: '/admin',
    title: 'Administrator Console — PennyVault',
    description: 'Restricted PennyVault administrator dashboard.',
    robots: 'noindex, nofollow',
    ogType: 'website',
    jsonLdType: 'WebPage',
  },
};

export function getRouteSeo(view: AppView, policyKey?: LegalPolicyKey): RouteSeoMetadata {
  if (view === 'legal') {
    const key = policyKey ?? 'terms-of-service';
    const label = LEGAL_TITLES[key] ?? 'Legal Policy (Draft)';
    return {
      path: `/legal/${key}`,
      title: `${label} — PennyVault`,
      description: `Review the PennyVault ${label}. Draft legal documentation prepared for pre-launch professional review.`,
      robots: 'index, follow',
      ogType: 'article',
      jsonLdType: 'WebPage',
    };
  }
  return ROUTE_SEO_MAP[view];
}

export function buildPathForRoute(view: AppView, policyKey?: LegalPolicyKey): string {
  return getRouteSeo(view, policyKey).path;
}

export function resolveRouteFromLocation(
  pathname: string,
  search: string,
  hash: string
): { view: AppView; policyKey: LegalPolicyKey } {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  if (cleanPath.startsWith('/legal/')) {
    const maybeKey = cleanPath.replace('/legal/', '') as LegalPolicyKey;
    if (maybeKey in LEGAL_TITLES) {
      return { view: 'legal', policyKey: maybeKey };
    }
    return { view: 'legal', policyKey: 'terms-of-service' };
  }

  for (const [viewKey, meta] of Object.entries(ROUTE_SEO_MAP) as [
    Exclude<AppView, 'legal'>,
    RouteSeoMetadata,
  ][]) {
    if (meta.path === cleanPath) {
      return { view: viewKey, policyKey: 'terms-of-service' };
    }
  }

  const params = new URLSearchParams(search);
  const queryView = params.get('view') as Exclude<AppView, 'legal'> | null;
  if (queryView && queryView in ROUTE_SEO_MAP) {
    return { view: queryView, policyKey: 'terms-of-service' };
  }

  const cleanHash = hash.replace(/^#/, '') as Exclude<AppView, 'legal'>;
  if (cleanHash && cleanHash in ROUTE_SEO_MAP) {
    return { view: cleanHash, policyKey: 'terms-of-service' };
  }

  return { view: 'landing', policyKey: 'terms-of-service' };
}

export function getConfiguredSiteOrigin(): string {
  const envUrl = (import.meta.env.VITE_SITE_URL as string | undefined)?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applySeoToDocument(view: AppView, policyKey?: LegalPolicyKey): void {
  if (typeof document === 'undefined') return;
  const meta = getRouteSeo(view, policyKey);
  const origin = getConfiguredSiteOrigin();
  const canonicalUrl = origin ? `${origin}${meta.path}` : meta.path;

  document.title = meta.title;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:type', meta.ogType);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertCanonical(canonicalUrl);

  let ldScript = document.getElementById('pv-structured-data') as HTMLScriptElement | null;
  if (!ldScript) {
    ldScript = document.createElement('script');
    ldScript.id = 'pv-structured-data';
    ldScript.type = 'application/ld+json';
    document.head.appendChild(ldScript);
  }

  const structuredData =
    meta.robots === 'noindex, nofollow'
      ? null
      : {
          '@context': 'https://schema.org',
          '@type': meta.jsonLdType,
          name: 'PennyVault',
          url: canonicalUrl,
          description: meta.description,
          applicationCategory: meta.jsonLdType === 'WebApplication' ? 'FinanceApplication' : undefined,
          operatingSystem: meta.jsonLdType === 'WebApplication' ? 'Web' : undefined,
        };

  ldScript.textContent = structuredData ? JSON.stringify(structuredData) : '';
}
