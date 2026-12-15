# PennyVault Security Specification (Phase 2)

## 1. Data Invariants

1. **Identity & Privilege Separation**: A standard user profile (`/users/{userId}`) always initializes with `role == 'member'`, `availablePoints == 0`, `pendingPoints == 0`, `lifetimeRecoveredCents == 0`, and `totalSubmissions == 0`. Users cannot promote themselves to admin or edit their own point balances.
2. **Server-Controlled Admin Authority**: Administrator privileges are derived solely from Firebase Auth custom claims (`request.auth.token.admin == true`) or restricted `/admins/{uid}` document existence (`request.auth.token.email_verified == true`), with zero hardcoded email addresses in client code or `firestore.rules`.
3. **PII Isolation**: Email addresses, ledger records, policy acceptances, and support requests in `/users/{userId}`, `/submissions/{submissionId}`, `/transactions/{txId}`, `/policyAcceptances/{accId}`, and `/supportRequests/{reqId}` are strictly readable only by the owning user (`request.auth.uid == userId`) or a verified administrator.
4. **Synthetic Trade-In Math Integrity**: Every `/submissions/{submissionId}` document must have `isSyntheticTest == true`, `status == 'pending'` on creation, `1 <= cardCount <= 25`, `grossCents <= cardCount * 200`, matching tier rate (`70` for 1–4, `75` for 5–9, `80` for 10+), `pennyPoints + platformRetainedCents == grossCents`, and integer-precision rounding bounds `(pennyPoints * 100) >= (grossCents * recoveryRatePercent - 50)` and `(pennyPoints * 100) <= (grossCents * recoveryRatePercent + 50)`.
5. **Terminal State Locking & Audit Trail**: Once a submission reaches `'approved'` or `'rejected'`, non-admin users cannot alter or delete it, standard users cannot transition any submission status, and admin approvals atomically write `/transactions` and `/securityAudits` entries.
6. **Temporal & Structural Integrity**: `createdAt` and `updatedAt` must equal `request.time`; `createdAt` and ownership fields (`uid`, `userId`) are immutable after creation; unknown shadow fields are rejected via `keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Admin Privilege Escalation**: Non-admin user writes `{ uid: attackerUid, email: "x@y.com", role: "admin" }` to `/users/{attackerUid}` -> `PERMISSION_DENIED`.
2. **Direct Admin Registry Creation**: Non-admin user writes `{ uid: attackerUid, ... }` to `/admins/{attackerUid}` -> `PERMISSION_DENIED`.
3. **Initial Balance Injection**: New user creates `/users/{attackerUid}` with `availablePoints: 50000` -> `PERMISSION_DENIED`.
4. **Profile Ledger Tampering**: Existing user updates `/users/{userId}` with `{ availablePoints: 10000 }` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: User creates `/users/{userId}` with extra field `{ isVerified: true }` -> `PERMISSION_DENIED`.
6. **Cross-User PII & Ledger Read / List**: Non-admin user calls `get(/users/{otherUid})`, `list(/users)`, `list(/transactions)`, or `list(/securityAudits)` -> `PERMISSION_DENIED`.
7. **Unscoped Submissions List Scrape**: Non-admin user queries `/submissions` without `where('userId', '==', auth.uid)` -> `PERMISSION_DENIED`.
8. **Auto-Approved Submission Spoof**: User creates `/submissions/{id}` with `status: "approved"` -> `PERMISSION_DENIED`.
9. **Over-Cap Card Value Spoof**: User creates `/submissions/{id}` with `cardCount: 1, grossCents: 5000` ($50.00 exceeds $2.00 cap) -> `PERMISSION_DENIED`.
10. **Tier Rate & Rounding Inflation**: User creates `/submissions/{id}` with `cardCount: 2, recoveryRatePercent: 80` OR `cardCount: 2, grossCents: 200, recoveryRatePercent: 70, pennyPoints: 200, platformRetainedCents: 0` -> `PERMISSION_DENIED`.
11. **Identity Spoofing on Submission / Support / Policy Acceptance**: User A writes `/submissions/{id}`, `/supportRequests/{id}`, or `/policyAcceptances/{id}` with `userId: userB` -> `PERMISSION_DENIED`.
12. **Client Timestamp Backdating / Resource Poisoning**: User writes a document with forged `createdAt` or `id` exceeding 128 chars -> `PERMISSION_DENIED`.
