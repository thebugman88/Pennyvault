import type { EnvironmentMode } from './validationConstants.ts';

export interface PennyVaultRuntimeConfig {
  maxBalanceCents: number;
  minBalanceCents: number;
  tier1RatePercent: number;
  tier2RatePercent: number;
  tier3RatePercent: number;
  pointsPerDollar: number;
  maxCardsPerSubmission: number;
  dailySubmissionLimit: number;
  submissionCooldownSeconds: number;
  bulkHourlyLimit: number;
  supportDailyLimit: number;
  supportCooldownSeconds: number;
  apiRequestsPerMinute: number;
  dashboardPageSize: number;
  adminPageSize: number;
  currentPolicyVersion: string;
  sandboxOnly: boolean;
  environmentMode: EnvironmentMode;
  maintenanceMode: boolean;
  submissionsSuspended: boolean;
  liveVerificationKillSwitch: boolean;
  rewardIssuanceKillSwitch: boolean;
}

export const DEFAULT_APP_CONFIG: PennyVaultRuntimeConfig = {
  maxBalanceCents: 200,
  minBalanceCents: 1,
  tier1RatePercent: 70,
  tier2RatePercent: 75,
  tier3RatePercent: 80,
  pointsPerDollar: 100,
  maxCardsPerSubmission: 25,
  dailySubmissionLimit: 10,
  submissionCooldownSeconds: 15,
  bulkHourlyLimit: 6,
  supportDailyLimit: 5,
  supportCooldownSeconds: 60,
  apiRequestsPerMinute: 120,
  dashboardPageSize: 20,
  adminPageSize: 25,
  currentPolicyVersion: '2026.12-draft-v2',
  sandboxOnly: true,
  environmentMode: 'sandbox',
  maintenanceMode: false,
  submissionsSuspended: false,
  liveVerificationKillSwitch: true,
  rewardIssuanceKillSwitch: true,
};

export function checkSubmissionThrottle(params: {
  recentSubmissionTimestampsMs: number[];
  nowMs?: number;
  config?: PennyVaultRuntimeConfig;
}): { allowed: boolean; reason: string | null; remainingDaily: number } {
  const now = params.nowMs ?? Date.now();
  const cfg = params.config ?? DEFAULT_APP_CONFIG;
  const oneDayMs = 24 * 60 * 60 * 1000;
  const last24h = params.recentSubmissionTimestampsMs.filter((ts) => now - ts < oneDayMs);

  if (last24h.length >= cfg.dailySubmissionLimit) {
    return {
      allowed: false,
      reason: `Daily sandbox limit reached (${cfg.dailySubmissionLimit} submissions per 24 hours).`,
      remainingDaily: 0,
    };
  }

  const latest = last24h.reduce((max, ts) => (ts > max ? ts : max), 0);
  if (latest > 0 && now - latest < cfg.submissionCooldownSeconds * 1000) {
    const waitSec = Math.ceil((cfg.submissionCooldownSeconds * 1000 - (now - latest)) / 1000);
    return {
      allowed: false,
      reason: `Please wait ${waitSec}s before logging another synthetic batch.`,
      remainingDaily: cfg.dailySubmissionLimit - last24h.length,
    };
  }

  return {
    allowed: true,
    reason: null,
    remainingDaily: cfg.dailySubmissionLimit - last24h.length,
  };
}
