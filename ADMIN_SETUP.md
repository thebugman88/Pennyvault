# Administrator Provisioning & RBAC Setup (`ADMIN_SETUP.md`)

## 1. Zero Hardcoded Admins Guarantee
PennyVault **never** embeds administrator email addresses or UIDs in source code, `firestore.rules`, or repository documentation. Admin access is granted exclusively through:
1. Firebase Auth custom claims (`admin: true`, `pvRole: '<AdminRole>'`).
2. Corresponding verified document in `/admins/{uid}` with `active: true`.
3. `email_verified === true` on the authenticated Firebase user.

## 2. RBAC Role Hierarchy
| Role | Primary Capabilities (Phase 3 Synthetic Scope) |
|---|---|
| `super_admin` | Full governance: state transitions, fraud flags, disputes, ledger adjustments, runtime config & kill switches, security audits, rate limits |
| `admin` | Submissions lifecycle transitions, fraud flags, disputes, ledger adjustments, audits, rate limits, integrations readiness |
| `financial_operator` | Submissions verification/acquisition/issuance transitions, dispute resolutions, ledger adjustments |
| `fraud_reviewer` | Read submissions/users/audits/rate limits; transition suspicious batches to `flagged_for_fraud` |
| `customer_support` | Read submissions, users, and integration readiness for member assistance |
| `read_only_auditor` | Read-only inspection across health, users, submissions, audits, and rate limits |

## 3. Owner-Operated CLI (`/scripts/provision-admin.ts`)
Run from a trusted local workstation or Google Cloud Shell authenticated with Application Default Credentials (`gcloud auth application-default login` or an owner service account with Firebase Auth Admin + Cloud Datastore User IAM roles):

### Inspect Existing Claims & Registry
```bash
npx tsx scripts/provision-admin.ts --inspect --uid <FIREBASE_UID>
```

### Dry-Run Grant (Preview Without Mutating)
```bash
npx tsx scripts/provision-admin.ts --grant --uid <FIREBASE_UID> --role super_admin --actor owner-cli --reason "Initial bootstrap" --dry-run
```

### Grant Administrator Role
```bash
npx tsx scripts/provision-admin.ts --grant --uid <FIREBASE_UID> --role super_admin --actor owner-cli --reason "Initial owner provisioning"
```

### Revoke Administrator Role
```bash
npx tsx scripts/provision-admin.ts --revoke --uid <FIREBASE_UID> --actor owner-cli --reason "Offboarding"
```

> **Important**:
> - The target account must already have signed in via Google so `emailVerified === true`.
> - After `--grant` or `--revoke`, the target user must sign out and sign back in (or call `getIdToken(true)`) so refreshed custom claims appear in their ID token.
> - Inside Starter Tier AI Studio preview containers lacking GCP IAM permissions, the CLI detects `PERMISSION_DENIED` and prints exact Cloud Shell instructions rather than failing silently.
