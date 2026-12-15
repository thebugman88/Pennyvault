import { RewardCategory, SupportTopic } from '../lib/validationConstants';

export type AppView =
  | 'landing'
  | 'dashboard'
  | 'trade-in'
  | 'calculator'
  | 'rewards'
  | 'profile'
  | 'admin'
  | 'about'
  | 'how-it-works'
  | 'faq'
  | 'contact'
  | 'supported-cards'
  | 'penny-points'
  | 'security-trust'
  | 'coming-soon'
  | 'legal';

export type LegalPolicyKey =
  | 'terms-of-service'
  | 'privacy-policy'
  | 'cookie-policy'
  | 'acceptable-use'
  | 'gift-card-submission'
  | 'ownership-declaration'
  | 'fraud-prevention'
  | 'rewards-redemption'
  | 'refund-reversal'
  | 'dispute-resolution'
  | 'account-deletion'
  | 'data-retention'
  | 'electronic-signature'
  | 'accessibility';

export interface TradeInCard {
  merchant: string;
  testLabel: string;
  balanceCents: number;
}

export type SubmissionStatus = 'pending' | 'approved' | 'rejected';
export type SubmissionMode = 'individual' | 'bulk';

export interface TradeInSubmission {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  mode: SubmissionMode;
  status: SubmissionStatus;
  isSyntheticTest: true;
  cardCount: number;
  grossCents: number;
  recoveryRatePercent: number;
  pennyPoints: number;
  platformRetainedCents: number;
  cards: TradeInCard[];
  reviewNote?: string;
  reviewedBy?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PointTransaction {
  id: string;
  userId: string;
  submissionId: string;
  type: 'credit_recovery' | 'reversal' | 'adjustment';
  pointsDelta: number;
  grossCents: number;
  isSyntheticTest: true;
  note?: string;
  createdBy: string;
  createdAtMs: number;
}

export interface PolicyAcceptanceRecord {
  id: string;
  userId: string;
  policyKey: string;
  policyVersion: string;
  isDraftPolicy: boolean;
  acceptedAtMs: number;
}

export interface SupportRequestRecord {
  id: string;
  userId: string;
  senderName: string;
  senderEmail: string;
  topic: SupportTopic;
  message: string;
  status: 'open' | 'reviewed' | 'closed';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  preferredRewardCategory: RewardCategory;
  emailNotifications: boolean;
  role: 'member';
  availablePoints: number;
  pendingPoints: number;
  lifetimeRecoveredCents: number;
  totalSubmissions: number;
  acceptedPolicyVersion?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PlatformStats {
  totalUsers: number;
  totalSubmissions: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  totalGrossCents: number;
  approvedRecoveredPoints: number;
  approvedRetainedCents: number;
}
