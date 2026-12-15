# Changelog

## Phase 2 — Documentation, Security, SEO & Legal Foundation
### Added
- **Security & Cost Controls**:
  - Added `/src/lib/appConfig.ts` (`DEFAULT_APP_CONFIG`, `checkSubmissionThrottle`), `/src/lib/metadataCache.ts`, and `/src/lib/appCheck.ts`.
  - Expanded `firebase-blueprint.json` and `firestore.rules` with `/transactions`, `/rewardCatalog`, `/merchantCompatibility`, `/policyAcceptances`, `/supportRequests`, `/securityAudits`, and `/appConfig`.
  - Added `/src/lib/appConfig.test.ts` and expanded `firestore.rules.test.ts` to cover custom-claim admin rules and rounding-bypass rejection.
- **SEO & Public Pages**:
  - Added `/src/lib/seo.ts`, `/public/favicon.svg`, `/public/manifest.webmanifest`, `/public/robots.txt`, `/public/sitemap.xml`, and dynamic SEO middleware in `vite.config.ts`.
  - Added `/src/lib/infoContent.ts` and `/src/components/InfoPages.tsx` (8 public informational pages + authenticated support ticket submission).
  - Added `/src/lib/legalPolicies.ts` and `/src/components/LegalPage.tsx` (14 draft policy documents + versioned user consent logging).
- **Documentation**:
  - Created 20 repository documentation files covering architecture, database schema, security, privacy, compliance, business model, deployment, testing, and readiness.

### Changed
- Removed hardcoded bootstrap admin email from `firestore.rules` and `src/lib/firestoreService.ts`; enforced `request.auth.token.admin == true || exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
- Strengthened `firestore.rules` `isValidSubmission` with integer rounding-bounds validation (`pennyPoints * 100` within `+-50` of `grossCents * recoveryRatePercent`).
- Upgraded `src/App.tsx` and `src/components/AppShell.tsx` from hash-only routing to clean path-based SPA routing with dynamic metadata and structured footer navigation.
- Updated `src/components/UserDashboard.tsx` to display the immutable Points Ledger and daily sandbox quota, and updated `src/components/AdminDashboard.tsx` with cursor-paginated submission loading (`startAfter`).

### Fixed
- Fixed integer-rounding exploit gap in `firestore.rules` where Phase 1 rules only checked `pennyPoints <= grossCents`.
- Fixed topic enum alignment across `InfoPages.tsx`, `validationConstants.ts`, and `firestore.rules` (`supportRequests`).

---

## Phase 1 — Initial Foundation
- Implemented Landing Page, Google Sign-In, User Dashboard, Synthetic Trade-In (Individual & Bulk), Reward Calculator, Upcoming Rewards Preview, Profile Settings, and initial Admin Console.
- Established integer-cent recovery calculations (`pennyMath.ts`) and initial Firestore schema/rules.
