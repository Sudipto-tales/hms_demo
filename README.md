# hms_demo

Interactive front-end demo of **HMS Cloud** — a multi-tenant Hospital Management System.

**Live demo:** https://sudipto-tales.github.io/hms_demo/

Pages (on GitHub Pages they open without `.html`, e.g. `/hms_demo/dashboard`):

- `/` (`index.html`) — sign-in
- `/verify` — phone verification page opened from the sign-in QR code
- `/dashboard` — the app (staff, roles, care, pharmacy, HR, billing, subscription, account, payments)
- `/card#…` — a patient's health card on its own, opened by scanning the QR on the back of the card
- `/platform` (`platform.html`) — the **Platform Console** (admin.hms.com) for the HMS team: tenants, subscriptions, payments, access requests

Demo logins:

| Login | Password | Notes |
| --- | --- | --- |
| `admin` | `Admin@123` | security answer `Pune` |
| `doctor` | `Doctor@123` | |
| `reception` | `Front@123` | |
| `pharmacy` | `Pharma@123` | a pharmacy is one system with a single login |

Use **View as** in the header to switch to any role, including Pharmacy and Patient.

Platform Console login: `platform` / `Platform@123`, then any 6-digit code. Use **Signed in as** to switch between Owner, Finance, Support and Viewer.

## What to try

- **Platform Console** — tenants in grid or list view; the Active switch asks for a reason. Add a tenant (category → plan → modules → theme → admin). Verify payment proofs (above ₹50,000 needs a second team member). Approve a password reset (5-minute countdown). Start persona access.
- **Setup Flows** (console) — edit the Hospital / Clinic / Medical Shop / Other flow (add, reorder, required), then **Publish**. Open the hospital dashboard as Admin: its setup checklist now follows that flow.
- **System Map** (console, Owner or Developer) — pick a process to see its path, click any box for checkpoints and functions. **Simulate incident** › *Bad release* turns Pharmacy red, opens an alert with the error and the suspect release; **Roll back** on Deployments clears it.
- **Subscription ends** — test panel › Simulations › *Subscription expires*. As Admin you get the Renew screen (pay by bank/UPI, submit proof); as any other role you get “contact your organisation”. Then *Platform verifies payment* unlocks everything.

- **Paper prescriptions** — front desk or doctor photographs the prescription (camera or file/PDF). It is saved on the patient profile and portal and sent to the chosen pharmacy.
- **Counter (POS)** — Pharmacy › Counter (POS). Scan a barcode (or press *Simulate scan*), type a medicine or salt, ↑ ↓ Enter to add. Stock comes from the earliest-expiring batch first (FEFO). Bill discount, CGST/SGST split per GST rate, round off. Pay by cash (with change), UPI (QR), card, or credit (khata). Schedule H / H1 medicines need the prescriber; H1 sales go to the H1 register. Hold bills (F8), charge (F9), sale returns with a credit note.
- **Stock** — Pharmacy › Stock. Batch-wise stock per pharmacy with expiry alerts, a reorder list, Receive stock (GRN), transfers between pharmacies, adjustments, a stock count, return to supplier / write-off and the Schedule H1 register (CSV export). Every change is a row in an append-only ledger, and the Ledger tab checks that every batch balance adds up. Dispensing a prescription takes stock from the same ledger.
- **Pharmacies** — the admin adds pharmacies (each gets exactly one login), pauses them, and compares sales and revenue. A pharmacy login sees only its queue, dispenses and issues payment slips.
- **Invoice templates** — Payments › Invoice Template: Classic (with logo), Minimal (no logo) or Modern (colour band). Used for invoices, receipts and pharmacy slips.
- **Health card** — patient profile › Overview, or My Health Card in the portal. Tap to flip; the QR opens the card on any phone.
- **Bills** — unpaid bills show a floating pay button (patient portal) or a Collect button (patient profile).
- **Media storage** — user menu › Media storage: keep downloads on the device or point them to a Google Drive / OneDrive / Dropbox folder link.
- **Assistant** — the floating robot bottom-right answers questions and jumps to the right page.

Signing in keeps you signed in on this browser for 8 hours, or until you use **Sign out**. Opening the dashboard without a session sends you back to sign-in.

Plain HTML + Tailwind (CDN) + vanilla JS. No build step and no backend: all data is fictional and lives in memory.
Payment gateway keys, bank details and OTPs in the demo are random look-alikes — nothing is sent anywhere.
Payment, account and gateway pages are behind a 6-digit PIN: any 6 digits work in the demo.
Clean URLs: `assets/route.js` links pages without `.html` on a real host and keeps the file names when opened from disk or `localhost`.
Not built yet: pharmacy medicine bulk upload (CSV / Excel) and purchase orders.
