# PennyVault Product & Engineering Roadmap

## Phase 1 — Core Foundation (Completed)
- Branded dark charcoal, copper, bronze, and emerald UI system (`AppShell`, `PennyVaultLogo`, responsive mobile bottom navigation).
- Public landing page explaining micro-balance gift card recovery (`$0.01–$2.00` balances, `70%`/`75%`/`80%` tiers, `100 pts = $1.00`).
- Firebase Authentication (Google Sign-In) and Firestore user profile provisioning.
- Integer-cent `pennyMath` engine and interactive Reward Calculator.
- Individual and bulk synthetic trade-in sandbox workflows.
- User Dashboard, Upcoming Rewards preview, Account Settings, and initial Admin Console.

## Phase 2 — Documentation, Security, SEO & Legal Foundation (Current Release)
- Full repository audit and remediation of Phase 1 security gaps (removal of hardcoded bootstrap admin email; enforcement of Firebase Auth custom claims + restricted `/admins/{uid}`; integer-precision rounding bounds in `firestore.rules`).
- Expanded Firestore schema (`transactions`, `rewardCatalog`, `merchantCompatibility`, `policyAcceptances`, `supportRequests`, `securityAudits`, `appConfig`).
- Cost-protection controls: daily per-user submission cap, submission cooldown throttling, cursor pagination in admin review, TTL metadata caching, and Firebase App Check readiness.
- Full SEO architecture: clean path-based SPA routing, dynamic per-route metadata, canonical URLs, JSON-LD structured data, branded SVG favicon, PWA manifest, env-configurable `robots.txt` & `sitemap.xml`, and `noindex, nofollow` on private routes.
- 8 public informational pages (including Firestore-backed Contact & Support form) and 14 draft legal/policy pages with versioned acknowledgement logging.
- Complete suite of 20 repository documentation files.

## Phase 3 — Backend API Gateway & Verification Infrastructure (Planned)
- Provision dedicated backend Express / Cloud Functions / Cloud Run runtime with IAM privileges for Firebase Admin SDK (`setCustomUserClaims`, server-side validation, automated audit logs).
- Enforce server-side verification for every element in variable-length `cards` arrays and transactional server-side rate limiting.
- Formal legal counsel review and finalization of all 14 draft policy documents.
- Cloud Monitoring billing budgets, quota alerts, and automated Firestore emulator CI tests.

## Phase 4 — Authorized Merchant Integrations & Live Redemption (Future)
- Execute authorized merchant/aggregator agreements for gift card balance checks and clearing.
- Implement PCI/financial compliance workflows, fraud scoring, and AML/KYC checks where legally required.
- Enable live digital reward catalog fulfillment and redemption reversals.
