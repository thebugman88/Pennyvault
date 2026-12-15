# Production Readiness Assessment

**Current Verdict: NOT READY FOR COMMERCIAL LAUNCH (Phase 2 Foundation Complete)**

PennyVault is verified and functional for **pre-launch synthetic sandbox testing, documentation, SEO discovery, and draft policy review**. It is **not** ready for live consumer funds or real gift card ingestion until the blockers below are resolved.

## Production Launch Blockers
1. **Dedicated Backend API Runtime (Phase 3)**:
   - Deploy an IAM-privileged Express / Cloud Run or Cloud Functions backend to run `firebase-admin`, validate every `cards[]` element server-side, and enforce transactional rate limits.
2. **Owner Assignment of Admin Custom Claims & App Check**:
   - Assign `{ admin: true }` custom claims via trusted CLI/Cloud Shell.
   - Register and enforce Firebase App Check (`VITE_FIREBASE_APPCHECK_SITE_KEY`) in Firebase Console.
3. **Legal Counsel Sign-Off**:
   - Have qualified legal counsel review, customize, and finalize all 14 draft policy documents (removing all `DRAFT` notices) and assess money-transmitter / stored-value / gift-card escheatment compliance.
4. **Authorized Merchant & Fulfillment Integrations**:
   - Execute written merchant/aggregator agreements and integrate server-side balance verification and digital reward issuance APIs.
5. **Cloud Cost & Quota Monitoring**:
   - Configure Google Cloud Billing alerts (e.g., 50%, 90%, 100% monthly threshold emails) and Firestore daily read/write/delete quota caps in GCP Console.
6. **Production Domain & Hosting Rewrites**:
   - Set `VITE_SITE_URL` to the final HTTPS domain, rebuild `sitemap.xml` / `robots.txt`, configure SPA rewrites, and add the domain to Firebase Auth Authorized Domains.
