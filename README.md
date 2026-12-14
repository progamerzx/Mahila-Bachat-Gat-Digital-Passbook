# महिला बचत गट डिजिटल पासबुक | Mahila Bachat Gat Digital Passbook

An **offline-first, bilingual (Marathi & English)** mobile web app (PWA) and **Android app (Capacitor)** built for rural **Mahila Bachat Gats** (Women's Self-Help Groups). It replaces error-prone paper registers with a transparent, shared digital passbook that works even in villages with unreliable mobile networks.

---

## Why This Exists
Rural Bachat Gats typically track monthly savings, internal loans, EMIs, and fines in physical notebooks held by one person. This leads to calculation errors, lack of transparency for members, and missed follow-ups.

This app solves that with:
- **Zero-cost transparency**: Every member logs in with her **10-digit phone number + 4-digit PIN** (no paid SMS/OTP gateway needed) to see the group's total fund, interest earned, active borrowers, and her own personal passbook in real time.
- **Role-based control**: Only the **Adhyaksha (President)** or **Sachiv (Secretary)** can record savings, allot loans, collect EMIs, log fines, or post meeting notes.
- **Works without internet**: All entries are saved locally on the phone using **IndexedDB (Dexie.js)** and sync automatically to the cloud (**PostgreSQL / Supabase**) as soon as internet returns.
- **Zero-cost WhatsApp sharing**: One-tap `wa.me` deep links send Marathi/English meeting summaries, loan receipts, due reminders, and meeting notes directly to the group's existing WhatsApp group.

---

## Key Features

| Feature | Who Can Use | Description |
| :--- | :--- | :--- |
| **Bilingual UI (मराठी / English)** | All Members | Instant language switch with Devanagari numerals (`₹१०,५००`) in Marathi mode. |
| **Digital Passbook & Group Dashboard** | All Members | View Total Group Fund, Total Savings, Interest Earned, Outstanding Loans, Fines, and Personal Balance. |
| **Monthly Savings Register** | Adhyaksha / Sachiv | Tappable member cards with `सर्व` / `बाकी` / `जमा` filters and one-handed bottom-sheet entry (Cash / UPI). |
| **Internal Loans & EMI Tracker** | Adhyaksha / Sachiv | Allot loans with live **flat monthly interest** calculation, record EMIs, and share receipts. |
| **Late Fee / Fine (`दंड`) Tracker** | Adhyaksha / Sachiv | Log late fees or meeting absence fines; automatically added to the Total Group Fund. |
| **Meeting Notes (`सभा नोंद`)** | View: All • Add: Officers | Record meeting minutes, attendance count, and next meeting date; share directly to WhatsApp. |
| **Automated Due Reminders** | Officers (1-tap) • All (View) | Automatically highlights members with pending monthly savings or due EMIs for the current month. |
| **Downloadable PDF Reports** | All Members | Export personal **PDF Passbook**, **Loan/EMI Receipts**, and **Monthly Group Financial Report** (with native Android share). |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client ["Mobile Web (PWA) & Capacitor Android"]
        UI["React + Vite + Tailwind CSS\n(Marathi / English i18n)"]
        Dexie["Dexie.js (IndexedDB)\nLocal Tables + sync_queue"]
        SW["Service Worker\n(Workbox App Shell Cache)"]
        PDF["jsPDF + html2canvas\n& wa.me Deep Links"]
        Cap["Capacitor Plugins\n(Filesystem, Share, Network)"]
    end

    subgraph Server ["Backend API (Node.js + Express)"]
        Auth["Auth Middleware\n(4-digit PIN + JWT)"]
        Sync["Idempotent Sync API\n(/api/sync/push & pull)"]
        REST["Domain Routes\n(Groups, Members, Savings, Loans, EMIs, Fines, Sabha)"]
    end

    DB[("PostgreSQL (Supabase)\nAuto-Created Empty Schema")]

    UI <--> Dexie
    UI --> PDF
    PDF --> Cap
    Dexie <-->|"Online: Auto-Sync"| Sync
    UI <-->|"Login / Initial Fetch"| Auth
    Auth --> DB
    Sync --> DB
    REST --> DB
```

### How Offline Sync Works
1. When an officer records a saving, loan, EMI, fine, or meeting note, it is written **immediately** to IndexedDB (`Dexie.js`) so the UI updates even with zero signal.
2. Each action is queued in `sync_queue` with a unique `client_mutation_id` (UUID).
3. When the phone reconnects (`online` event or tapping the Cloud icon in the header), pending items are pushed to `POST /api/sync/push`.
4. The backend records each `client_mutation_id` in `sync_log` so retrying over a flaky village connection **never creates duplicate entries**.
5. After first login, salted SHA-256 PIN credentials are cached locally so members and officers can still unlock the app offline.

---

## Tech Stack

- **Frontend**: React 19, Vite 6, Tailwind CSS v4, Lucide Icons
- **Offline Storage**: Dexie.js (IndexedDB) + `vite-plugin-pwa` (Workbox Service Worker)
- **Backend API**: Node.js, Express, `bcryptjs`, `jsonwebtoken`
- **Database**: PostgreSQL (Supabase) with automatic schema initialization on startup (no pre-seeded dummy data)
- **WhatsApp & PDF**: `wa.me` Deep Links + `jsPDF` + `html2canvas`
- **Android Packaging**: Capacitor (`@capacitor/android`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor/network`)

---

## Getting Started

### Prerequisites
- **Node.js** v20+ and **npm**
- **PostgreSQL / Supabase** connection string *(optional — if omitted, the backend starts with an empty in-memory store for quick local testing)*

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:
```env
PORT=4000
JWT_SECRET=your-random-secret-key
# Use Supabase's IPv4 Session Pooler URL, or leave blank for empty in-memory mode
DATABASE_URL=
```

Start the backend:
```bash
npm run dev
```
> When `DATABASE_URL` is provided, the backend automatically runs `src/db/schema.sql` on startup to create all 8 tables (`groups`, `members`, `savings`, `loans`, `emi_payments`, `fines`, `meeting_notes`, `sync_log`) if they do not exist—with **no pre-seeded data**.

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser (or mobile DevTools view).
1. Tap **Create New Group (`नवीन गट तयार करा`)** to register your Bachat Gat and Adhyaksha account.
2. Add members from **मुख्य (Home) → सदस्य (Members)** with their phone numbers and 4-digit PINs.

### 3. Build for Android (Capacitor)
```bash
cd frontend
npm run build
npx cap sync android
npx cap open android
```
From Android Studio, you can run the app on a phone/emulator or build a signed APK/AAB.

### 4. Run Automated Tests
```bash
npm --prefix backend test
```

---

## Project Structure

```text
├── backend/
│   ├── src/
│   │   ├── config/env.js         # Environment configuration
│   │   ├── db/
│   │   │   ├── schema.sql        # PostgreSQL / Supabase DDL (8 tables)
│   │   │   ├── pool.js           # pg Pool + auto-schema + empty memory fallback
│   │   │   └── repository.js     # Unified DB & idempotent mutation logic
│   │   ├── middleware/auth.js    # JWT & Adhyaksha/Sachiv role guards
│   │   ├── routes/               # auth, sync, and ledger endpoints
│   │   └── utils/loanMath.js     # Flat monthly interest & EMI split math
│   └── tests/api.test.js         # Unit & API integration tests
└── frontend/
    ├── android/                  # Capacitor native Android project
    ├── capacitor.config.json
    ├── vite.config.js            # Vite + Tailwind + Workbox PWA config
    └── src/
        ├── components/           # Layout, CloudSyncButton, BottomSheet, MemberSelector, UmedEmblem
        ├── db/                   # Dexie.js schema & offline syncEngine
        ├── i18n/                 # Marathi (mr.json) & English (en.json) + Devanagari formatter
        ├── pages/                # Login, Dashboard, Savings, Loans, Passbook, Sabha, Members
        └── services/             # API client, offlineAuth, wa.me builders, jsPDF generator
```
