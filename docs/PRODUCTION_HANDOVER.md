# MT MOTORS & MT CAR DEALS — Production Handover, Deployment & Operations Guide

## 1. Architecture Summary
- **Frontend**: React 19 + TypeScript + Tailwind CSS + Recharts + React Router SPA.
- **Backend**: Express (`server.ts`) running on port 3000 with Vite middleware in dev and static `dist/` hosting in production.
- **Persistence**:
  - Current runtime uses an atomic persistent server disk store (`./data/mtmotors-db.json`) so all CRUD, CRM, test drives, acquisitions, imports, CMS edits, and audit logs persist across reloads and restarts without requiring paid cloud billing.
  - Production Firebase templates (`firestore.rules`, `firestore.indexes.json`, `storage.rules`, `.env.example`) are ready for connection once authorized Firebase credentials are supplied.

## 2. Environment Setup
1. Copy `.env.example` to `.env`.
2. Set `APP_MODE=production` and `DEMO_MODE=false` only after QA sign-off and dealership approval.
3. Configure `ADMIN_BOOTSTRAP_EMAIL` and `ADMIN_BOOTSTRAP_PASSWORD` on the server (or claim the initial Super Admin once through `/admin`). Never commit `.env` or prefix private keys with `VITE_`.
4. Never enable search engine indexing (`allowPublicIndexing` in CMS) until final live domain cutover (`https://mtmotors.shop/`).

## 3. Role-Based Access Control (RBAC)
- **Super Admin**: Full control over staff provisioning, settings, integrations, backups, audit logs, inventory, CRM, and CMS.
- **Dealership Manager**: Full inventory, CRM, appointments, acquisitions, campaigns, CMS, and reports (cannot manage Super Admin staff or global credentials).
- **Sales Executive**: Scoped strictly to assigned customer leads and test-drive appointments.
- **Inventory Manager**: Vehicle CRUD, OLX/CarWale staging & verification queue, media library, and Sell Car conversions.
- **Content Manager**: Website CMS, legal pages, festival banners, and media library.

## 4. OLX & CarWale Import Policy
- Automated scraping / CAPTCHA bypass is intentionally disabled.
- Use the **OLX / CarWale Import & Verification Centre** in `/admin` to stage allowlisted HTTPS URLs, CSV exports, or JSON payloads.
- All imported records enter staging, run duplicate & price-conflict checks, and require explicit dealer approval before moving to Inventory Draft or Published.

## 5. Backup & Recovery
- Use **Admin -> Reports & Backup -> Download Full JSON Backup** to export sanitized snapshots (credentials and active sessions are automatically excluded).
- Schedule daily disk backups of `./data/mtmotors-db.json` and `./uploads/` (or Cloud Firestore scheduled exports once connected to GCP).
- Before cutting over to a live Firebase project, deploy `firestore.rules`, `firestore.indexes.json`, and `storage.rules` via Firebase CLI and verify with emulator tests.
