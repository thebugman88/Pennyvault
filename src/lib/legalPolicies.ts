import { LegalPolicyKey } from '../types/pennyvault';
import { DEFAULT_APP_CONFIG } from './appConfig';

export interface LegalPolicySection {
  heading: string;
  body: string;
}

export interface LegalPolicyDocument {
  key: LegalPolicyKey;
  title: string;
  shortTitle: string;
  version: string;
  lastUpdated: string;
  summary: string;
  sections: LegalPolicySection[];
}

const DRAFT_NOTICE =
  'DRAFT DOCUMENT — Prepared for pre-launch architecture and compliance planning only. Requires formal review by qualified legal counsel before public commercial launch.';

export const LEGAL_POLICIES: LegalPolicyDocument[] = [
  {
    key: 'terms-of-service',
    title: 'Terms of Service (Draft)',
    shortTitle: 'Terms of Service',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Governs use of the PennyVault web application during pre-launch sandbox testing and future platform milestones.',
    sections: [
      { heading: '1. Draft & Prototype Status', body: `${DRAFT_NOTICE} PennyVault currently operates solely as a synthetic testing environment. No real gift card purchase, liquidation, or monetary payout is offered.` },
      { heading: '2. Eligibility & Accounts', body: 'Access to dashboard and trade-in sandbox features requires a verified Google account. Automated scraping, privilege escalation attempts, or submission of real gift card credentials is strictly prohibited.' },
      { heading: '3. Synthetic Penny Points', body: 'Penny Points earned in the current prototype carry no cash value, are non-transferable, and represent simulated balances only.' },
    ],
  },
  {
    key: 'privacy-policy',
    title: 'Privacy Policy (Draft)',
    shortTitle: 'Privacy Policy',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Explains what account information PennyVault collects via Google Sign-In and Firestore and how it is protected.',
    sections: [
      { heading: '1. Data Collected', body: 'When you sign in with Google, PennyVault stores your Firebase UID, email address, display name, optional avatar URL, reward category preference, synthetic submission records, and policy acknowledgement timestamps.' },
      { heading: '2. Purpose & Data Minimization', body: 'Data is used strictly to operate your sandbox dashboard, display your Points Ledger, and support administration review workflows. PennyVault does not sell personal information.' },
      { heading: '3. Security & Access Control', body: 'User records are isolated in Cloud Firestore using strict ownership rules and verified authentication checks.' },
    ],
  },
  {
    key: 'cookie-policy',
    title: 'Cookie Policy (Draft)',
    shortTitle: 'Cookie Policy',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Describes essential browser storage and authentication session tokens used by PennyVault and Firebase.',
    sections: [
      { heading: '1. Strictly Necessary Storage', body: 'Firebase Authentication uses browser IndexedDB and local session storage tokens solely to keep you signed in and protect requests against CSRF or replay attacks.' },
      { heading: '2. Third-Party Advertising Cookies', body: 'PennyVault does not deploy third-party advertising trackers or cross-site marketing cookies in this phase.' },
      { heading: '3. Optional App Check Protection', body: 'When Firebase App Check is enabled by the operator, verification tokens may be used solely to distinguish legitimate browsers from automated bots.' },
    ],
  },
  {
    key: 'acceptable-use',
    title: 'Acceptable Use Policy (Draft)',
    shortTitle: 'Acceptable Use',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Defines permitted and prohibited behavior across PennyVault tools, APIs, and sandbox forms.',
    sections: [
      { heading: '1. Prohibited Submissions', body: 'Users must never enter real gift card numbers, real PIN codes, stolen payment credentials, or personally identifiable third-party data into any sandbox field.' },
      { heading: '2. Platform Integrity', body: 'Users may not attempt to bypass daily submission limits, forge point calculations, scrape user lists, or probe unauthorized Firestore collections.' },
    ],
  },
  {
    key: 'gift-card-submission',
    title: 'Gift Card Submission Policy (Draft)',
    shortTitle: 'Submission Policy',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Sets balance caps ($0.01–$2.00), batch tier rules, and synthetic-only constraints for trade-in submissions.',
    sections: [
      { heading: '1. $2.00 Maximum Balance Cap', body: 'Eligible gift card submissions are strictly capped at $2.00 (200 cents) per card, with a minimum of $0.01 (1 cent).' },
      { heading: '2. Tiered Payout Schedule', body: '1–4 cards recover 70%, 5–9 cards recover 75%, and 10–25 cards recover 80% of gross eligible balance in Penny Points (100 points = $1.00).' },
      { heading: '3. Sandbox Limitation', body: 'Until live merchant clearing is formally launched, all submissions must remain synthetic test entries marked isSyntheticTest: true.' },
    ],
  },
  {
    key: 'ownership-declaration',
    title: 'Ownership Declaration (Draft)',
    shortTitle: 'Ownership Declaration',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Outlines planned submitter ownership attestations for future live submissions without waiving statutory consumer protections.',
    sections: [
      { heading: '1. Lawful Ownership Attestation', body: 'When live gift card submissions are introduced in a future phase, submitters will be asked to confirm that they lawfully own the submitted gift card balance and are authorized to transfer it.' },
      { heading: '2. Preservation of Platform Legal Obligations', body: 'IMPORTANT: This declaration is a standard provenance attestation only. It does NOT eliminate, disclaim, or waive PennyVault’s legal responsibilities, anti-fraud compliance obligations, or non-waivable consumer rights under applicable law.' },
    ],
  },
  {
    key: 'fraud-prevention',
    title: 'Fraud Prevention Policy (Draft)',
    shortTitle: 'Fraud Prevention',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Details server-side validation, rate limiting, and audit trails designed to deter abusive submissions.',
    sections: [
      { heading: '1. Rate Limiting & Quotas', body: 'Accounts are subject to cooldown intervals and daily submission caps to deter scripted abuse and unexpected infrastructure charges.' },
      { heading: '2. Review & Audit Logging', body: 'Submission approvals and rejections create immutable audit records in Firestore for administrator accountability.' },
    ],
  },
  {
    key: 'rewards-redemption',
    title: 'Rewards and Redemption Policy (Draft)',
    shortTitle: 'Rewards Policy',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Explains Penny Points valuation (100 points = $1.00) and future digital reward fulfillment conditions.',
    sections: [
      { heading: '1. Point Value & Accounting', body: 'Each Penny Point represents $0.01 in planned catalog value (100 Penny Points = $1.00).' },
      { heading: '2. Future Fulfillment Activation', body: 'Live reward redemption is disabled during the pre-launch synthetic sandbox phase. Catalog items shown in the Rewards section are previews only.' },
    ],
  },
  {
    key: 'refund-reversal',
    title: 'Refund and Reversal Policy (Draft)',
    shortTitle: 'Refund & Reversal',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Covers cancellation of pending submissions and point reversals for invalid or disputed batches.',
    sections: [
      { heading: '1. Pending Cancellation', body: 'Users may delete or cancel their own synthetic submissions while status remains pending.' },
      { heading: '2. Post-Approval Reversals', body: 'If an approved entry is later found invalid or erroneous, administrators may record an offsetting reversal entry in the Points Ledger.' },
    ],
  },
  {
    key: 'dispute-resolution',
    title: 'Dispute Resolution Policy (Draft)',
    shortTitle: 'Dispute Resolution',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Describes informal support escalation and pre-launch review procedures prior to counsel-drafted governing law terms.',
    sections: [
      { heading: '1. Support-First Resolution', body: 'Users with questions about submission calculations or account status may file a documented support request via the Contact & Support page.' },
      { heading: '2. Pending Jurisdiction & Arbitration Review', body: 'Formal governing law, venue, and dispute procedures will be established by qualified legal counsel prior to commercial launch.' },
    ],
  },
  {
    key: 'account-deletion',
    title: 'Account Deletion Policy (Draft)',
    shortTitle: 'Account Deletion',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Describes how users can request account closure and removal of personal profile records.',
    sections: [
      { heading: '1. Deletion Requests', body: 'Signed-in users can submit an account deletion request via the Contact & Support page under Privacy & Policy Question.' },
      { heading: '2. Scope of Removal', body: 'Profile metadata and pending sandbox entries are removed upon verification, subject to retaining anonymized audit logs where required for security integrity.' },
    ],
  },
  {
    key: 'data-retention',
    title: 'Data Retention Policy (Draft)',
    shortTitle: 'Data Retention',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Outlines planned retention windows for profile data, ledger entries, support tickets, and security audits.',
    sections: [
      { heading: '1. Active Sandbox Records', body: 'User profiles, synthetic submissions, and policy acceptance logs are retained while the account remains active or until deletion is requested.' },
      { heading: '2. Audit & Compliance Logs', body: 'Security audit trails and ledger records follow least-retention principles aligned with financial recordkeeping requirements to be finalized before launch.' },
    ],
  },
  {
    key: 'electronic-signature',
    title: 'Electronic Signature Agreement (Draft)',
    shortTitle: 'E-Signature Agreement',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Addresses electronic consent to policy versions and digital disclosures.',
    sections: [
      { heading: '1. Electronic Records & Acknowledgements', body: 'When you click to acknowledge a draft policy version while signed in, PennyVault records a server-timestamped policyAcceptance record tied to your account UID and policy version.' },
      { heading: '2. Hardware & Software Requirements', body: 'Accessing electronic disclosures requires a modern web browser with JavaScript enabled and an active internet connection.' },
    ],
  },
  {
    key: 'accessibility',
    title: 'Accessibility Statement (Draft)',
    shortTitle: 'Accessibility',
    version: DEFAULT_APP_CONFIG.currentPolicyVersion,
    lastUpdated: 'December 2026 (Draft)',
    summary:
      'Details PennyVault’s commitment to WCAG-aligned contrast, keyboard navigation, and screen-reader support.',
    sections: [
      { heading: '1. Design Standards', body: 'PennyVault uses semantic HTML landmarks, visible keyboard focus rings, >=44px interactive touch targets on mobile, and high-contrast dark charcoal and copper/emerald typography.' },
      { heading: '2. Feedback', body: 'If you encounter an accessibility barrier on any route, please report it through our Contact & Support form.' },
    ],
  },
];

export function getLegalPolicy(key: LegalPolicyKey): LegalPolicyDocument {
  return LEGAL_POLICIES.find((p) => p.key === key) ?? LEGAL_POLICIES[0];
}
