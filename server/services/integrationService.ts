import type { PennyVaultRuntimeConfig } from '../../src/lib/appConfig.ts';
import { SYNTHETIC_TEST_MERCHANTS } from '../../src/lib/syntheticCatalog.ts';

export interface IntegrationConnectorDescriptor {
  id: string;
  name: string;
  category: 'balance_verification' | 'liquidation' | 'reward_fulfillment' | 'fraud_telemetry';
  mode: 'synthetic_sandbox';
  liveEnabled: boolean;
  killSwitchEngaged: boolean;
  readinessStatus: 'architecture_ready_sandbox_only' | 'awaiting_merchant_agreement';
  summary: string;
}

export function getIntegrationReadinessSnapshot(
  config: PennyVaultRuntimeConfig
): {
  sandboxOnly: boolean;
  liveVerificationKillSwitch: boolean;
  rewardIssuanceKillSwitch: boolean;
  connectors: IntegrationConnectorDescriptor[];
} {
  return {
    sandboxOnly: config.sandboxOnly,
    liveVerificationKillSwitch: config.liveVerificationKillSwitch,
    rewardIssuanceKillSwitch: config.rewardIssuanceKillSwitch,
    connectors: [
      {
        id: 'merchant-balance-gateway',
        name: 'Authorized Merchant Balance Adapter',
        category: 'balance_verification',
        mode: 'synthetic_sandbox',
        liveEnabled: false,
        killSwitchEngaged: config.liveVerificationKillSwitch,
        readinessStatus: 'awaiting_merchant_agreement',
        summary:
          'Phase 4 interface prepared. Live merchant queries and real card PANs are strictly disabled.',
      },
      {
        id: 'card-liquidation-clearing',
        name: 'Micro-Balance Clearing & Acquisition',
        category: 'liquidation',
        mode: 'synthetic_sandbox',
        liveEnabled: false,
        killSwitchEngaged: true,
        readinessStatus: 'awaiting_merchant_agreement',
        summary:
          'Requires executed aggregator contracts and compliance sign-off prior to activation.',
      },
      {
        id: 'digital-reward-fulfillment',
        name: 'Digital Reward Catalog Fulfillment',
        category: 'reward_fulfillment',
        mode: 'synthetic_sandbox',
        liveEnabled: false,
        killSwitchEngaged: config.rewardIssuanceKillSwitch,
        readinessStatus: 'architecture_ready_sandbox_only',
        summary:
          'Ledger reservation & redemption state flows verified in sandbox; live voucher issuance remains disabled.',
      },
      {
        id: 'synthetic-catalog-compatibility',
        name: 'Synthetic Test Merchant Directory',
        category: 'fraud_telemetry',
        mode: 'synthetic_sandbox',
        liveEnabled: true,
        killSwitchEngaged: false,
        readinessStatus: 'architecture_ready_sandbox_only',
        summary: `Active sandbox catalog supporting ${SYNTHETIC_TEST_MERCHANTS.length} synthetic placeholder merchant profiles.`,
      },
    ],
  };
}
