import crypto from 'node:crypto';
import type { EnvironmentMode } from '../../src/lib/validationConstants.ts';
import type { DuplicateRegistryRecord } from '../../src/types/pennyvault.ts';

let ephemeralHmacKey: string | null = null;

function getFingerprintSecret(): string {
  const configured = (process.env.DUPLICATE_FINGERPRINT_SECRET || '').trim();
  if (configured.length >= 16) return configured;
  if (!ephemeralHmacKey) {
    ephemeralHmacKey = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralHmacKey;
}

export function normalizeSyntheticCardLabel(testLabel: string): string {
  return testLabel.trim().toUpperCase();
}

export function buildDuplicateRegistryKey(
  environment: EnvironmentMode,
  testLabel: string
): {
  registryId: string;
  testLabelNormalized: string;
  cardFingerprint: string;
} {
  const testLabelNormalized = normalizeSyntheticCardLabel(testLabel);
  const digest = crypto
    .createHash('sha256')
    .update(`${environment}:${testLabelNormalized}`)
    .digest('hex');

  const cardFingerprint = crypto
    .createHmac('sha256', getFingerprintSecret())
    .update(`${environment}:${testLabelNormalized}`)
    .digest('hex');

  return {
    registryId: `dup_${environment}_${digest.slice(0, 24)}`,
    testLabelNormalized,
    cardFingerprint,
  };
}

export function canReuseDuplicateRecord(
  record: DuplicateRegistryRecord | null
): boolean {
  return record === null || record.status === 'released';
}
