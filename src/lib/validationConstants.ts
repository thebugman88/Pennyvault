export const VALIDATION_LIMITS = {
  ID_MIN_LENGTH: 1,
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  POLICY_KEY_PATTERN: /^[a-z0-9_-]+$/,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MIN: 3,
  EMAIL_MAX: 160,
  PHOTO_URL_MAX: 500,
  MERCHANT_MAX: 60,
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
} as const;

export type RewardCategory = (typeof VALIDATION_LIMITS.REWARD_CATEGORIES)[number];
export type SupportTopic = (typeof VALIDATION_LIMITS.SUPPORT_TOPICS)[number];
