# Features Matrix (Working vs. Simulated)

## Implemented & Working Features
| Feature | Route / Location | Notes |
|---|---|---|
| Public Landing & Economics Overview | `/` | Explains $2.00 cap, 70%/75%/80% tiers, and synthetic preview |
| Google Sign-In & Registration | Header CTA / `/profile` | Uses Firebase Auth popup + verified-email user bootstrap |
| Interactive Reward Calculator | `/calculator` | Real-time integer-cent calculation (`100 pts = $1.00`) + send to Trade-In |
| Individual & Bulk Synthetic Trade-In | `/trade-in` | Validates `$0.01–$2.00`, 1–25 cards, cooldown & daily limits |
| User Vault Dashboard & Points Ledger | `/dashboard` | Live Firestore subscriptions, search/filter, cancel pending, quota, ledger |
| Profile & Account Settings | `/profile` | Updates display name, reward preference, and email opt-in |
| Protected Admin Console | `/admin` | Custom claims / `/admins/{uid}` gate, cursor pagination, approve/reject + audit log |
| 8 Public Info Pages + Support Form | `/about`, `/how-it-works`, `/faq`, `/contact`, `/supported-cards`, `/penny-points`, `/security-trust`, `/coming-soon` | Firestore-backed support ticket submission on `/contact` |
| 14 Draft Legal & Policy Pages | `/legal/*` | Versioned policy viewer + Firestore `policyAcceptances` recording |
| SEO & Crawl Control | `vite.config.ts`, `src/lib/seo.ts` | Clean path routing, dynamic titles/meta, JSON-LD, `sitemap.xml`, `robots.txt`, `noindex` on private routes |

## Simulated / Placeholder Features
| Feature | Route | Simulation Boundary |
|---|---|---|
| Synthetic Card Catalog | `/trade-in`, `/supported-cards` | Placeholder brands and `TEST-*` labels only; no real card credentials |
| Digital Rewards Preview | `/rewards` | Non-redeemable catalog preview; redemption locked |
| Draft Legal Policies | `/legal/*` | Architectural drafts pending qualified legal counsel review |
