# Administrator Provisioning & RBAC Setup (`ADMIN_SETUP.md`)

## 1. Zero Hardcoded Admins Guarantee
PennyVault **never** embeds administrator email addresses or UIDs in source code, `firestore.rules`, or repository documentation. Admin access is granted exclusively through:
1. Firebase Auth custom claims (`admin: true`, `pvRole: '<AdminRole>'`) validated against the strict 6-role allowlist.
2. `email_verified === true` on the authenticated Firebase user.
3. Optional restriction evaluation on `/admins/{uid}` (`revoked !== true`, `disabled !== true`, `active !== false`, and matching `role`), which can only deny/restrict access and **never** grants privileges when claims are absent.

## 2. RBAC Role Hierarchy
| Role | Primary Capabilities (Phase 3.5 Synthetic Scope) |
|---|---|
| `super_admin` | Full governance: state transitions, fraud flags, disputes, ledger adjustments, runtime config (non-kill-switch bounds), diagnostics, security audits, rate limits |
| `admin` | Submissions lifecycle transitions, fraud flags, disputes, ledger adjustments, diagnostics, audits, rate limits, integrations readiness |
| `financial_operator` | Submissions verification/acquisition/issuance transitions, dispute resolutions, ledger adjustments |
| `fraud_reviewer` | Read submissions/users/audits/rate limits; transition suspicious batches to `flagged_for_fraud` |
| `customer_support` | Read submissions, users, and support tickets for member assistance |
| `read_only_auditor` | Read-only inspection across health/diagnostics, users, submissions, audits, and rate limits |

## 3. Owner-Operated CLI (`/scripts/provision-admin.ts`)
Run from a trusted local workstation or Google Cloud Shell authenticated with Application Default Credentials (`gcloud auth application-default login` or an owner service account with Firebase Auth Admin + Cloud Datastore User IAM roles):

### Inspect Existing Claims & Registry
```bash
./node_modules/.bin/tsx scripts/provision-admin.ts --inspect --uid <FIREBASE_UID>
```

### Dry-Run Grant (Preview Without Mutating)
```bash
./node_modules/.bin/tsx scripts/provision-admin.ts --grant --uid <FIREBASE_UID> --role super_admin --actor owner-cli --reason "Initial bootstrap" --dry-run
```

### Grant Administrator Role
```bash
./node_modules/.bin/tsx scripts/provision-admin.ts --grant --uid <FIREBASE_UID> --role super_admin --actor owner-cli --reason "Initial owner provisioning"
```

### Revoke Administrator Role
```bash
./node_modules/.bin/tsx scripts/provision-admin.ts --revoke --uid <FIREBASE_UID> --actor owner-cli --reason "Offboarding"
```

> **Token Refresh & Revocation Notes (Phase 3.5)**:
> - The target account must already have signed in via Google so `emailVerified === true`.
> - After `--grant`, the target user must sign out and sign back in (or call `getIdToken(true)`) because Firebase Auth ID tokens cache custom claims for up to 1 hour until refreshed.
> - `--revoke` clears custom claims, sets `revoked: true, active: false` in `/admins/{uid}`, and invokes `revokeRefreshTokens(uid)` so sensitive backend endpoints (`REQUIRE_TOKEN_REVOCATION_CHECK=true`) and `firestore.rules` immediately reject cached tokens.
> - Inside Starter Tier AI Studio preview containers lacking GCP IAM permissions, the CLI detects `PERMISSION_DENIED` and prints exact Cloud Shell instructions rather than failing silently.

