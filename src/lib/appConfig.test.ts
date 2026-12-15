import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSubmissionThrottle, DEFAULT_APP_CONFIG } from './appConfig';
import { clearMetadataCache, getCachedMetadata, setCachedMetadata } from './metadataCache';

test('checkSubmissionThrottle enforces cooldown and daily 24h cap', () => {
  const now = 1_700_000_000_000;

  // Empty history -> allowed with full remaining quota
  const fresh = checkSubmissionThrottle({ recentSubmissionTimestampsMs: [], nowMs: now });
  assert.equal(fresh.allowed, true);
  assert.equal(fresh.remainingDaily, DEFAULT_APP_CONFIG.dailySubmissionLimit);

  // Within 15s cooldown -> blocked
  const cooling = checkSubmissionThrottle({
    recentSubmissionTimestampsMs: [now - 4_000],
    nowMs: now,
  });
  assert.equal(cooling.allowed, false);
  assert.match(cooling.reason ?? '', /wait/i);

  // Outside cooldown -> allowed
  const pastCooldown = checkSubmissionThrottle({
    recentSubmissionTimestampsMs: [now - 20_000],
    nowMs: now,
  });
  assert.equal(pastCooldown.allowed, true);
  assert.equal(pastCooldown.remainingDaily, DEFAULT_APP_CONFIG.dailySubmissionLimit - 1);

  // Daily cap reached (10 within 24h) -> blocked
  const maxedTimestamps = Array.from({ length: 10 }, (_, idx) => now - (idx + 1) * 60_000);
  const maxed = checkSubmissionThrottle({
    recentSubmissionTimestampsMs: maxedTimestamps,
    nowMs: now,
  });
  assert.equal(maxed.allowed, false);
  assert.equal(maxed.remainingDaily, 0);
  assert.match(maxed.reason ?? '', /Daily sandbox limit reached/);

  // Entries older than 24h do not count toward daily limit
  const expiredTimestamps = Array.from(
    { length: 12 },
    (_, idx) => now - 25 * 60 * 60 * 1000 - idx * 1000
  );
  const rolledOver = checkSubmissionThrottle({
    recentSubmissionTimestampsMs: expiredTimestamps,
    nowMs: now,
  });
  assert.equal(rolledOver.allowed, true);
  assert.equal(rolledOver.remainingDaily, DEFAULT_APP_CONFIG.dailySubmissionLimit);
});

test('metadataCache respects TTL expiration and manual clearing', () => {
  clearMetadataCache();
  const baseTime = 1_700_000_000_000;

  setCachedMetadata('appConfig:public', { tier1RatePercent: 70 }, 10_000, baseTime);
  assert.deepEqual(getCachedMetadata('appConfig:public', baseTime + 5_000), {
    tier1RatePercent: 70,
  });
  assert.equal(getCachedMetadata('appConfig:public', baseTime + 10_001), null);

  setCachedMetadata('k1', 'v1', 60_000, baseTime);
  clearMetadataCache('k1');
  assert.equal(getCachedMetadata('k1', baseTime + 100), null);
});
