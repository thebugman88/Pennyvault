# Security Architecture & Audit Report

## 1. Threat Model & Core Invariants
PennyVault protects user identity, synthetic submission integrity, administrator privileges, and Cloud Firestore budgets through server-enforced rules and client validation.

1. **Identity & Privilege Separation**:
   - All authenticated actions require `request.auth != null && request.auth.token.email_verified == true`.
   - `/users/{userId}` initializes strictly with `role: 'member'`, `availablePoints: 0`, `pendingPoints: 0`, `lifetimeRecoveredCents: 0`, and `totalSubmissions: 0`.
   - Users cannot elevate `role`, modify their own points, or bypass `acceptedPolicyVersion` formatting.
2. **Server-Controlled Admin Authority**:
   - Hardcoded admin emails from Phase 1 were **completely removed** from `firestore.rules` and `src/lib/firestoreService.ts`.
   - `isAdmin()` enforces `isVerifiedUser() && (request.auth.token.admin == true || exists(/databases/$(database)/documents/admins/$(request.auth.uid)))`.
   - `/admins/{uid}` is never writable by non-admin clients.
3. **Financial & Math Integrity**:
   - `isValidSubmission()` enforces `isSyntheticTest == true`, `status == 'pending'`, `1 <= cardCount <= 25`, `grossCents <= cardCount * 200`, exact tier rate (`70`/`75`/`80`), `pennyPoints + platformRetainedCents == grossCents`, and integer rounding bounds:
     `pennyPoints * 100 >= grossCents * recoveryRatePercent - 50` and `<= grossCents * recoveryRatePercent + 50`.
   - Approved/rejected submissions are locked against non-admin mutation or deletion.
4. **Immutable Ledger & Audit Trail**:
   - `/transactions/{txId}` and `/securityAudits/{auditId}` are readable only by owners (for transactions) or admins (for both) and writable **only** by verified administrators.
5. **Default-Deny Net & Allowlists**:
   - All collections enforce `keys().hasAll(...)` and `keys().hasOnly(...)` against shadow fields, paired with `match /{document=**} { allow read, write: if false; }`.

## 2. Firebase App Check Preparation
`/src/lib/appCheck.ts` integrates `initializeAppCheck` (`ReCaptchaV3Provider`) safely when `VITE_FIREBASE_APPCHECK_SITE_KEY` is configured. Until a reCAPTCHA v3 site key is registered in the Firebase Console by the project owner, App Check stays dormant so local/preview testing continues cleanly without breaking auth.

## 3. Known Security Limitations Requiring Future Server Runtime (Phase 3)
1. **Starter Tier Admin SDK IAM Limitation**: AI Studio's Starter Tier preview server runs without Firebase project IAM permissions, so `firebase-admin` cannot mint custom claims (`{ admin: true }`) or run privileged backend endpoints inside this preview sandbox.
2. **Variable-Length Array Element Inspection**: Firestore Security Rules v2 cannot loop over arbitrary-length arrays (`cards[1..24]`). Rules verify `cards[0]` strictly and enforce `grossCents <= cardCount * 200`; per-card element validation (`1 <= balanceCents <= 200`) across indices `1..N-1` is enforced client-side today and must be duplicated in a Phase 3 server API endpoint before accepting real submissions.
3. **Server-Side Rate Limiting**: Current daily submission caps (`10/24h`) and cooldowns (`15s`) are enforced client-side via `checkSubmissionThrottle`. Server-enforced counters in Cloud Functions / Express API are planned for Phase 3.

## 4. Assigning Administrator Privileges (Owner Action Required)
Run the snippet below from a trusted local machine or Cloud Shell authenticated with Firebase Admin SDK credentials for project `project-90e9551b-d29a-4e8d-b86`:

```js
import admin from 'firebase-admin';
admin.initializeApp();

const targetUid = 'REPLACE_WITH_ADMIN_FIREBASE_UID';
const targetEmail = 'REPLACE_WITH_ADMIN_EMAIL';

await admin.auth().setCustomUserClaims(targetUid, { admin: true });
await admin.firestore().collection('admins').doc(targetUid).set({
  uid: targetUid,
  email: targetEmail,
  grantedBy: 'owner-bootstrap-cli',
  createdAt: admin.firestore.FieldValue.serverTimestamp(),
});
```
After running, the admin user must sign out and sign back in so the refreshed ID token includes `admin: true`.
