export const VALIDATION_LIMITS = {
  ID_MIN_LENGTH: 1,
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  POLICY_KEY_PATTERN: /^[a-z0-9_-]+$/,
  SYNTHETIC_LABEL_PATTERN: /^[a-zA-Z0-9_-]{3,40}$/,
  // Reject 13-19 digit PAN-like inputs so real gift card / payment numbers are never accepted
  PAN_LIKE_PATTERN: /\b(?:\d[ -]*?){13,19}\b/,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MIN: 3,
  EMAIL_MAX: 160,
  PHOTO_URL_MAX: 500,
  MERCHANT_MAX: 60,
  TEST_LABEL_MIN: 3,
  TEST_LABEL_MAX: 40,
  REVIEW_NOTE_MAX: 300,
  POLICY_VERSION_MAX: 32,
  SUPPORT_MESSAGE_MIN: 10,
  SUPPORT_MESSAGE_MAX: 1000,
  MAX_CARDS_PER_SUBMISSION: 25,
  MIN_CARD_BALANCE_CENTS: 1,
  MAX_CARD_BALANCE_CENTS: 200,
  REWARD_CATEGORIES: ['retail', 'dining', 'digital', 'charity'] as const,
  SUPPORT_TOPICS: [
    'general',
    'sandbox_feedback',
    'security',
    'privacy_legal',
    'accessibility',
  ] as const,
  LIFECYCLE_STATES: [
    'draft',
    'submitted',
    'pending_verification',
    'balance_verified',
    'pending_acquisition',
    'acquired',
    'pending_liquidation',
    'liquidated',
    'reward_issued',
    'rejected',
    'cancelled',
    'disputed',
    'flagged_for_fraud',
    'reversed',
  ] as const,
  LEDGER_ENTRY_TYPES: [
    'pending_reward',
    'reward_issuance',
    'reward_reservation',
    'reward_redemption',
    'reward_cancellation',
    'reward_reversal',
    'admin_adjustment',
  ] as const,
  ADMIN_ROLES: [
    'super_admin',
    'admin',
    'financial_operator',
    'fraud_reviewer',
    'customer_support',
    'read_only_auditor',
  ] as const,
  ENVIRONMENT_MODES: ['sandbox', 'staging', 'production'] as const,
} as const;

export type RewardCategory = (typeof VALIDATION_LIMITS.REWARD_CATEGORIES)[number];
export type SupportTopic = (typeof VALIDATION_LIMITS.SUPPORT_TOPICS)[number];
export type TransactionLifecycleState = (typeof VALIDATION_LIMITS.LIFECYCLE_STATES)[number];
export type LedgerEntryType = (typeof VALIDATION_LIMITS.LEDGER_ENTRY_TYPES)[number];
export type AdminRole = (typeof VALIDATION_LIMITS.ADMIN_ROLES)[number];
export type UserRole = 'member' | AdminRole;
export type EnvironmentMode = (typeof VALIDATION_LIMITS.ENVIRONMENT_MODES)[number];

