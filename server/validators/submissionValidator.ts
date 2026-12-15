import { DEFAULT_APP_CONFIG, type PennyVaultRuntimeConfig } from '../../src/lib/appConfig.ts';
import { type RewardCategory, VALIDATION_LIMITS } from '../../src/lib/validationConstants.ts';
import type { SubmissionMode, TradeInCard } from '../../src/types/pennyvault.ts';

export interface ValidatedSubmissionPayload {
  mode: SubmissionMode;
  isSyntheticTest: true;
  cards: Array<TradeInCard & { category: RewardCategory }>;
  idempotencyKey?: string;
  acceptedPolicyVersion?: string;
}

export class RequestValidationError extends Error {
  public readonly statusCode = 400;
  public readonly code = 'VALIDATION_ERROR';
  public readonly details?: Record<string, unknown>;

  constructor(message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'RequestValidationError';
    this.details = details;
  }
}

const ALLOWED_TOP_LEVEL_KEYS = new Set([
  'mode',
  'isSyntheticTest',
  'cards',
  'idempotencyKey',
  'acceptedPolicyVersion',
]);

const ALLOWED_CARD_KEYS = new Set([
  'category',
  'merchant',
  'testLabel',
  'balanceCents',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateBulkSubmissionInput(
  rawBody: unknown,
  options?: {
    config?: PennyVaultRuntimeConfig;
    existingSyntheticIds?: Set<string>;
  }
): ValidatedSubmissionPayload {
  const cfg = options?.config ?? DEFAULT_APP_CONFIG;

  if (!isPlainObject(rawBody)) {
    throw new RequestValidationError('Request body must be a JSON object.');
  }

  for (const key of Object.keys(rawBody)) {
    if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
      throw new RequestValidationError(
        `Unexpected field "${key}" is not allowed in submission payload.`,
        { unexpectedField: key }
      );
    }
  }

  if (rawBody.isSyntheticTest !== true) {
    throw new RequestValidationError(
      'Sandbox policy violation: isSyntheticTest must strictly be true in Phase 3.'
    );
  }

  if (rawBody.mode !== 'individual' && rawBody.mode !== 'bulk') {
    throw new RequestValidationError('Submission mode must be "individual" or "bulk".');
  }

  let idempotencyKey: string | undefined;
  if (rawBody.idempotencyKey !== undefined) {
    if (
      typeof rawBody.idempotencyKey !== 'string' ||
      rawBody.idempotencyKey.length < 4 ||
      rawBody.idempotencyKey.length > VALIDATION_LIMITS.ID_MAX_LENGTH ||
      !VALIDATION_LIMITS.ID_PATTERN.test(rawBody.idempotencyKey)
    ) {
      throw new RequestValidationError(
        'idempotencyKey must be 4–128 alphanumeric, underscore, or hyphen characters.'
      );
    }
    idempotencyKey = rawBody.idempotencyKey;
  }

  let acceptedPolicyVersion: string | undefined;
  if (rawBody.acceptedPolicyVersion !== undefined) {
    if (
      typeof rawBody.acceptedPolicyVersion !== 'string' ||
      rawBody.acceptedPolicyVersion.trim().length < 1 ||
      rawBody.acceptedPolicyVersion.trim().length > VALIDATION_LIMITS.POLICY_VERSION_MAX
    ) {
      throw new RequestValidationError('acceptedPolicyVersion has invalid length.');
    }
    acceptedPolicyVersion = rawBody.acceptedPolicyVersion.trim();
  }

  if (!Array.isArray(rawBody.cards)) {
    throw new RequestValidationError('cards must be a non-empty array.');
  }

  if (rawBody.cards.length < 1 || rawBody.cards.length > cfg.maxCardsPerSubmission) {
    throw new RequestValidationError(
      `Submissions must contain between 1 and ${cfg.maxCardsPerSubmission} synthetic cards.`
    );
  }

  if (rawBody.mode === 'individual' && rawBody.cards.length !== 1) {
    throw new RequestValidationError(
      'Individual submission mode must contain exactly 1 synthetic card.'
    );
  }

  const seenLabelsInBatch = new Set<string>();
  const validatedCards: Array<TradeInCard & { category: RewardCategory }> = [];

  for (let i = 0; i < rawBody.cards.length; i += 1) {
    const rawCard = rawBody.cards[i];
    if (!isPlainObject(rawCard)) {
      throw new RequestValidationError(`cards[${i}] must be a JSON object.`, { index: i });
    }

    for (const key of Object.keys(rawCard)) {
      if (!ALLOWED_CARD_KEYS.has(key)) {
        throw new RequestValidationError(
          `cards[${i}] contains unexpected field "${key}".`,
          { index: i, unexpectedField: key }
        );
      }
    }

    // 1. Card category
    if (
      typeof rawCard.category !== 'string' ||
      !VALIDATION_LIMITS.REWARD_CATEGORIES.includes(rawCard.category as RewardCategory)
    ) {
      throw new RequestValidationError(
        `cards[${i}].category must be one of: ${VALIDATION_LIMITS.REWARD_CATEGORIES.join(', ')}.`,
        { index: i }
      );
    }

    // 2. Merchant name
    if (typeof rawCard.merchant !== 'string') {
      throw new RequestValidationError(`cards[${i}].merchant must be a string.`, { index: i });
    }
    const merchant = rawCard.merchant.trim();
    if (merchant.length < 1 || merchant.length > VALIDATION_LIMITS.MERCHANT_MAX) {
      throw new RequestValidationError(
        `cards[${i}].merchant must be between 1 and ${VALIDATION_LIMITS.MERCHANT_MAX} characters.`,
        { index: i }
      );
    }
    if (VALIDATION_LIMITS.PAN_LIKE_PATTERN.test(merchant)) {
      throw new RequestValidationError(
        `cards[${i}].merchant rejected: real card numbers are prohibited.`,
        { index: i }
      );
    }

    // 3. Synthetic card identifier
    if (typeof rawCard.testLabel !== 'string') {
      throw new RequestValidationError(`cards[${i}].testLabel must be a string.`, { index: i });
    }
    const testLabel = rawCard.testLabel.trim();
    if (
      testLabel.length < VALIDATION_LIMITS.TEST_LABEL_MIN ||
      testLabel.length > VALIDATION_LIMITS.TEST_LABEL_MAX ||
      !VALIDATION_LIMITS.SYNTHETIC_LABEL_PATTERN.test(testLabel)
    ) {
      throw new RequestValidationError(
        `cards[${i}].testLabel must be 3–40 characters matching [a-zA-Z0-9_-].`,
        { index: i }
      );
    }
    if (VALIDATION_LIMITS.PAN_LIKE_PATTERN.test(testLabel) || /^\d{13,19}$/.test(testLabel)) {
      throw new RequestValidationError(
        `cards[${i}].testLabel rejected: real gift card or PAN patterns are prohibited.`,
        { index: i }
      );
    }

    // 4. Duplicate synthetic card identifier detection
    const normalizedLabel = testLabel.toUpperCase();
    if (seenLabelsInBatch.has(normalizedLabel)) {
      throw new RequestValidationError(
        `Duplicate synthetic card identifier "${testLabel}" found at cards[${i}].`,
        { index: i, duplicateLabel: testLabel }
      );
    }
    if (options?.existingSyntheticIds?.has(normalizedLabel)) {
      throw new RequestValidationError(
        `Synthetic card identifier "${testLabel}" has already been submitted.`,
        { index: i, duplicateLabel: testLabel }
      );
    }
    seenLabelsInBatch.add(normalizedLabel);

    // 5. Balance in integer cents (strict 1..200)
    if (
      typeof rawCard.balanceCents !== 'number' ||
      !Number.isInteger(rawCard.balanceCents) ||
      Number.isNaN(rawCard.balanceCents)
    ) {
      throw new RequestValidationError(
        `cards[${i}].balanceCents must be an integer number of USD cents.`,
        { index: i }
      );
    }
    if (rawCard.balanceCents < cfg.minBalanceCents) {
      throw new RequestValidationError(
        `cards[${i}].balanceCents must be at least ${cfg.minBalanceCents} cent.`,
        { index: i }
      );
    }
    if (rawCard.balanceCents > cfg.maxBalanceCents) {
      throw new RequestValidationError(
        `cards[${i}].balanceCents exceeds maximum eligible balance of ${cfg.maxBalanceCents} cents ($2.00).`,
        { index: i }
      );
    }

    validatedCards.push({
      category: rawCard.category as RewardCategory,
      merchant,
      testLabel,
      balanceCents: rawCard.balanceCents,
    });
  }

  return {
    mode: rawBody.mode,
    isSyntheticTest: true,
    cards: validatedCards,
    idempotencyKey,
    acceptedPolicyVersion,
  };
}
