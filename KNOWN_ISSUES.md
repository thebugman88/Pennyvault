# Known Issues & Architectural Limitations

1. **Starter Tier Firebase Admin SDK Limitation (Preview Sandbox)**:
   - AI Studio Starter Tier preview containers do not hold GCP IAM permissions to invoke `firebase-admin` (`auth.setCustomUserClaims()` or server-side Firestore writes) against the provisioned Firebase project.
   - *Impact*: Admin custom claims (`{ admin: true }`) cannot be minted automatically by the preview runtime; the project owner must assign the initial admin claim from a trusted owner-authenticated Firebase CLI / Cloud Shell session (see `SECURITY.md`).
2. **Variable-Length `cards` Array Element Validation in Rules**:
   - Firestore Security Rules v2 cannot iterate over dynamic arrays (`cards[1..24]`). Rules validate `cards[0]` strictly and verify `grossCents <= cardCount * 200`, while per-element checks (`1 <= balanceCents <= 200`) for indices `1..N-1` are currently enforced in client code (`createSyntheticSubmission`).
   - *Resolution*: Duplicate full array iteration in a Phase 3 server-side API route before live submissions launch.
3. **Client-Enforced Throttling**:
   - Daily submission quota (`10/24h`) and cooldown (`15s`) currently execute via `checkSubmissionThrottle()` in client code rather than server-side Firestore transaction counters or Cloud Functions.
4. **SPA Path Hosting Rewrite Requirement**:
   - Clean SEO routes (`/about`, `/legal/terms-of-service`, etc.) require static hosts in production to fall back to `index.html` for unknown paths while serving `/robots.txt`, `/sitemap.xml`, `/favicon.svg`, and `/manifest.webmanifest` directly.
5. **No Live Merchant Verification or Reward Fulfillment**:
   - By design in Phase 2, all balances, merchants, and rewards remain synthetic placeholders.
