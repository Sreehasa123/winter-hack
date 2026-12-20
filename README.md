# 🎄 Winter Hack – AI-Powered Secret Santa Platform

**Secret Santa, Sorted** is a full-stack, interactive Christmas gift exchange platform that transforms traditional Secret Santa into a secure, AI-assisted, and memorable digital experience — complete with a snowy 3D village, constraint-aware matching with late dropout repair, progressive identity detective gameplay, memory-driven gift suggestions, a shared event scrapbook, live route delivery tracking, and an in-app notification center.

[![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.169-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![AWS Amplify Gen 2](https://img.shields.io/badge/AWS%20Amplify-Gen%202-FF9900?logo=awsamplify&logoColor=white)](https://docs.amplify.aws/)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![Vitest](https://img.shields.io/badge/Vitest-2.1-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

---

## 📑 Table of Contents

- [🚀 Live Demo](#-live-demo)
- [🧭 Project Overview](#-project-overview)
- [✨ Key Features](#-key-features)
- [📸 Application Preview](#-application-preview)
- [🛠️ Technology Stack](#-technology-stack)
- [🏗️ System Architecture](#-system-architecture)
- [⚙️ Getting Started](#-getting-started)
- [🔐 Environment Configuration](#-environment-configuration)
- [🧪 Testing](#-testing)
- [📁 Project Structure](#-project-structure)
- [🛡️ Privacy and Security](#-privacy-and-security)
- [🗺️ Future Improvements](#-future-improvements)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [📬 Contact and Project Information](#-contact-and-project-information)

---

## 🚀 Live Demo

**Live Application:**

[ADD LIVE DEMO LINK HERE]

---

## 🧭 Project Overview

Traditional Secret Santa exchanges rely on spreadsheets, paper slips, or chat groups that routinely suffer from accidental spoiler leaks, manual re-draws when someone drops out at the last minute, generic gift guesses, and disconnected post-event sharing.

**Winter Hack (Secret Santa, Sorted)** solves these problems by combining deterministic graph algorithms, strict server-side data isolation, optional Google Gemini AI understanding, interactive Three.js 3D scenes, and a built-in **Demo Mode** so organizers, teams, families, and student groups can run complete exchanges either locally or on AWS Amplify Gen 2.

### Who It Is Built For
- **Event Organizers / Hosts:** Manage invite codes, off-limits pairs (couples, siblings, past pairings), draw execution, late dropouts, Mystery Detective schedules, Memory Wall moderation, and delivery oversight without seeing confidential pairings.
- **Exchange Participants:** Manage wishlists, exchange anonymous Q&As, write Santa letters, solve Mystery Detective clues, share memories for thoughtful gift matching, track incoming packages, and celebrate gift unwrapping in 3D.

---

## ✨ Key Features

### Core Secret Santa Experience
- **Constraint-Aware Draw & Feasibility Checks:** Deterministic matching algorithm supporting off-limits/forbidden pairs and optional single-cycle ordering (`drawAlgorithm.ts`).
- **Zero-Leak Late Dropout Repair:** Minimum-change repair algorithm (`repairAlgorithm.ts`) reassigns only affected participants when someone leaves after the draw, automatically clearing affected draft Santa letters without altering unrelated matches.
- **Live Group Members Panel:** Organizers view active statuses, emails, `wishlistReady`, and `letterWritten` boolean flags (`list-members`) while pairings remain hidden; regular participants view a sanitized roster without member emails.
- **Private Giftee Wishlist & Bought Checklist:** Only the assigned Secret Santa can inspect their giftee's wishlist and privately track purchased items (`get-recipient-wishlist`).
- **Santa Letters & Gift Open Reveal:** Givers compose holiday letters with signature policies (`ANONYMOUS` or `REVEAL`), unlocked when the organizer triggers **Open the Gifts** (`open-gifts`), paired with anonymous Q&A, thank-you replies, and content reporting.
- **Snowy 3D Christmas Village:** Interactive React Three Fiber landing story and village with Lite Mode and `prefers-reduced-motion` accessibility fallbacks.

### 🕵️ Mystery Identity Detective
- **Progressive Anonymous Clues:** Generates non-identifying clues from participant metadata (filtering out real names and email prefixes to prevent leaks) unlocked immediately and across organizer-configured dates.
- **Three-Guess Challenge:** Searchable suspect picker capped at 3 unique guesses validated server-side; incorrect guesses playfully unlock the next hint, and pairings stay locked on `/draw` until solved or authorized.
- **Dramatic 3D Reveal Scene:** Three.js glowing gift-unboxing celebration (`MysteryRevealScene.tsx`) with particle sparkles and confetti upon authorized reveal.
- **Organizer Controls:** Enable/disable Mystery Detective, adjust clue unlock & reveal schedules, inspect aggregate guess stats, and explicitly reset cases.

### 🎁 Memory-Based Gift Suggestions
- **Memories & Moments Scrapbook:** Optional private form allowing participants to share childhood stories, hobbies, celebrations, media interests, budgets, and consent preferences (`MemoriesMoments.tsx`).
- **AI & Rule-Based Gift Understanding:** Uses Google Gemini (`generativelanguage.googleapis.com`) when `GEMINI_API_KEY` is configured on the backend—or a deterministic theme-extraction engine in local Demo Mode—to generate **Nostalgia Gifts**, **Passion-Based Gifts**, and **Emotional Surprise Gifts** with *"Why This Gift Is Special"* explanations.
- **Strict Story Privacy:** Private stories remain visible only to the author; the assigned Secret Santa receives approved themes and gift ideas without seeing raw personal narratives.

### 📸 Secret Santa Memory Wall
- **Digital Event Scrapbook:** Upload gift photos (`JPG`, `JPEG`, `PNG`, `WEBP` via KMS-encrypted S3 in production or validated local previews in Demo Mode), thank-you notes, celebration moments, and consent-tagged group pictures.
- **Interactive Gallery & Timeline:** Masonry-style Polaroid cards, lightbox viewer, category/chronological phase filtering, search, reactions (`❤️`, `🎄`, `😂`, `✨` with duplicate prevention), comments, moderation controls, and *"The Secret Behind the Gift"* reveal links after reveal authorization.
- **Christmas Story Album Generator:** Synthesizes an organized multi-section event recap built strictly from user-submitted wall posts (`memoryWallEngine.ts`).

### 🚚 Gift Delivery Tracker
- **6-Stage Delivery Workflow:** Tracks `Gift Prepared` → `Gift Packed` → `Gift Dispatched` → `In Transit` → `Out for Delivery` → `Delivered` with chronological history logs, delay notices, and recipient confirmation (`GiftDeliveryTracker.tsx`).
- **Interactive Leaflet + OpenStreetMap Route:** Displays anonymized pickup hub (`Secret Santa Dispatch Hub (Protected)`), destination hub, route polyline, animated gift marker, last location update, and estimated arrival (`DeliveryMap.tsx`).
- **Demo Mode vs. Live Backend Tracking:**
  - **Simulated Tracking (`DEMO MODE`):** When `VITE_MOCK_MODE=true`, gift movement steps through city-level regional hub waypoints inside the browser with explicit `DEMO MODE` indicators.
  - **AWS Backend Mode (`LIVE_CARRIER`):** Stores manual organizer or Secret Santa sender status updates and city hubs in DynamoDB (`DeliveryTable`). External commercial courier GPS APIs (such as FedEx, UPS, or DHL webhooks) are **not** integrated; coordinates represent city-level dispatch and arrival hubs rather than live parcel GPS.
- **3D Arrival Celebration:** Dedicated Three.js unboxing scene (`DeliveryArrivalScene.tsx`) unlocks once the incoming package reaches `Delivered`.
- **Organizer Delivery Control Center:** Tracking ID search, delayed shipment monitoring, status filters, and inline status/courier updates (`/deliveries-admin`) without exposing `giverId` pairings.

### 🔔 In-App Notification Center
- **Navbar Notification Bell (`NotificationCenter.tsx`):** Displays real-time unread badge counts, scrollable chronological notification history across `GIFT_STATUS`, `MYSTERY_CLUE`, `DELIVERY_UPDATE`, `MEMORY_WALL`, and `EXCHANGE_EVENT`, click-to-navigate links, individual/bulk **Mark as read**, and **Clear notifications**.

---

## 📸 Application Preview

Add screenshots of the running application below by uncommenting and updating the paths once captured in `docs/screenshots/`:

### Home Page
<!-- Add Home Page screenshot: ![Home Page](docs/screenshots/home-page.png) -->

### Secret Santa Dashboard
<!-- Add Secret Santa Dashboard screenshot: ![Secret Santa Dashboard](docs/screenshots/dashboard.png) -->

### Mystery Identity Detective
<!-- Add Mystery Identity Detective screenshot: ![Mystery Identity Detective](docs/screenshots/mystery-detective.png) -->

### Memory-Based Gift Suggestions
<!-- Add Memory-Based Gift Suggestions screenshot: ![Memory-Based Gift Suggestions](docs/screenshots/memory-gifts.png) -->

### Memory Wall
<!-- Add Memory Wall screenshot: ![Memory Wall](docs/screenshots/memory-wall.png) -->

### Gift Delivery Tracker
<!-- Add Gift Delivery Tracker screenshot: ![Gift Delivery Tracker](docs/screenshots/delivery-tracker.png) -->

### Organizer Dashboard
<!-- Add Organizer Dashboard screenshot: ![Organizer Dashboard](docs/screenshots/organizer-dashboard.png) -->

---

## 🛠️ Technology Stack

| Layer | Technologies Used |
|---|---|
| **Frontend** | React 18, TypeScript 5.6, Vite 5.4, React Router DOM v6, Tailwind CSS, Framer Motion, Zustand, React Hook Form + Zod, Radix UI (`Dialog`, `Slider`, `Switch`, `Tooltip`), Lucide React |
| **Backend** | AWS Amplify Gen 2, AWS Lambda (15 TypeScript Node functions), Amazon API Gateway HTTP API (with Cognito JWT Authorizer), AWS Cognito User Pool, AWS Lambda Powertools (`@aws-lambda-powertools/logger`, `@aws-lambda-powertools/metrics`), `zod` |
| **Database & Storage** | Amazon DynamoDB (Amplify Data AppSync models + isolated KMS-encrypted stacks: `AssignmentTable`, `GiftNoteTable`, `MysteryTable`, `MemoryTable`, `MemoryWallTable`, `DeliveryTable`), Amazon S3 (KMS-encrypted `MemoryWallBucket`), Browser `localStorage` (local Demo Mode engine) |
| **AI Integration** | Google Gemini REST API (`GEMINI_API_KEY`, configurable `GEMINI_MODEL`) on backend Lambdas for Memory-Based Gift Suggestions & Memory Wall Story Album, with deterministic local Demo Mode engines |
| **Mapping & 3D Visualization** | Three.js, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `canvas-confetti`, `howler`, **Leaflet** + **OpenStreetMap** tile layers |
| **Testing & Tooling** | Vitest, React Testing Library (`@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`), `fast-check` (property-based testing), `jsdom`, ESLint, Prettier, `cross-env` |
| **Deployment** | AWS Amplify Hosting & Pipeline (`amplify.yml` using `npx ampx pipeline-deploy`), AWS CDK (`aws-cdk-lib`, `constructs`) |

---

## 🏗️ System Architecture

Winter Hack supports two seamless execution modes through a unified [api.ts](src/lib/api.ts) client:

1. **AWS Amplify Gen 2 Production Mode:** React authenticates users through Amazon Cognito and issues bearer JWT requests to Amazon API Gateway HTTP API. Specialized Lambda handlers validate inputs with Zod, enforce role/owner checks using Cognito `sub` claims, read/write AppSync DynamoDB tables or KMS-encrypted private tables, store uploaded wall media in S3, and optionally invoke Google Gemini over HTTPS.
2. **Local Demo / Mock Mode (`VITE_MOCK_MODE=true`):** When `VITE_MOCK_MODE=true` or no `amplify_outputs.json` API URL is present, `api.ts` routes calls to the in-browser deterministic engine ([mockEngine.ts](src/lib/mockEngine.ts)), persisting state in `localStorage` so every feature—including demo user switching (`Alex`, `Priya`, `Liam`, `Maya`, `Sam`) and in-app notifications—works immediately without AWS credentials.

```mermaid
flowchart TB
  subgraph Client["Frontend & Demo Mode"]
    UI["React 18 + Vite + Three.js + Leaflet"]
    API["Unified API Client (src/lib/api.ts)"]
    UI --> API
    API -->|VITE_MOCK_MODE=true| Mock["Local mockEngine + browser localStorage"]
  end

  subgraph AuthEdge["Authentication & API Gateway"]
    Host["AWS Amplify Hosting"]
    Cognito["Amazon Cognito User Pool (JWT Auth)"]
    APIGW["API Gateway HTTP API (JWT Authorizer)"]
    UI -->|HTTPS| Host
    UI -->|Sign-In / Tokens| Cognito
    API -->|Bearer JWT| APIGW
  end

  subgraph Compute["Backend AWS Lambda Functions (15 TypeScript Handlers)"]
    Core["Core Exchange & Pairing (create, join, run-draw, handle-dropout, get-my-assignment, get-recipient-wishlist, list-members)"]
    Letters["Gift Notes & Reveal (save-gift-note, get-my-gift-note, open-gifts, send-thank-you)"]
    Interactive["Interactive Features (mystery-detective, memory-gifts, memory-wall, delivery-tracker)"]
    APIGW --> Core
    APIGW --> Letters
    APIGW --> Interactive
  end

  subgraph Storage["Databases, Storage, AI & Monitoring"]
    AppSyncDDB[("DynamoDB Amplify Data (Exchange, Participant, Wishlist, ForbiddenPair, AuditLog, GiftQuestion)")]
    PrivateDDB[("KMS-Encrypted Private DynamoDB (Assignment, GiftNote, Mystery, Memory, MemoryWall, Delivery)")]
    S3[("KMS-Encrypted S3 Bucket (MemoryWallBucket)")]
    Gemini["Google Gemini REST API (Optional via GEMINI_API_KEY)"]
    CW["Amazon CloudWatch Logs & Powertools Metrics"]
    Core & Letters & Interactive --> AppSyncDDB
    Core & Letters & Interactive --> PrivateDDB
    Interactive -->|Wall Images| S3
    Interactive -->|Memory Suggestions & Story Album| Gemini
    APIGW & Core & Letters & Interactive --> CW
  end
```

For deeper design notes, see [Architecture Docs](docs/ARCHITECTURE.md), [Draw Algorithm](docs/DRAW_ALGORITHM.md), [Gift Notes](docs/GIFT_NOTES.md), and [Security & Privacy Threat Model](docs/SECURITY.md).

---

## ⚙️ Getting Started

### Prerequisites
- **Node.js** `20+`
- **npm** `10+`
- **Git**

### Local Setup

1. **Clone, navigate, install, and start in Local Demo Mode (no AWS credentials required)**

   ```bash
   git clone https://github.com/Sreehasa123/winter-hack.git
   cd winter-hack
   npm install
   npm run dev:mock
   ```

   On **Windows PowerShell**, if execution policies block `.ps1` shims, run the `.cmd` wrappers:

   ```powershell
   npm.cmd install
   npm.cmd run dev:mock
   ```

2. **Open the running app in your browser**

   Visit the Vite development server at:
   ```text
   http://localhost:5173
   ```

### Other Available Scripts
| Script | Purpose |
|---|---|
| `npm run dev` | Start Vite development server (uses `.env` configuration) |
| `npm run dev:mock` | Force `VITE_MOCK_MODE=true` and launch local demo server |
| `npm run build` | Run `tsc -b` and generate optimized production build in `dist/` |
| `npm run typecheck:backend` | Type-check all `amplify/` backend TypeScript code |
| `npm test` | Run all Vitest test suites |
| `npm run lint` | Run ESLint and Prettier formatting checks |
| `npm run sandbox` | Launch an AWS Amplify Gen 2 personal cloud sandbox (`npx ampx sandbox`) |

---

## 🔐 Environment Configuration

Inspect [`.env.example`](.env.example) for supported configuration variables:

| Variable | Required? | Purpose |
|---|---|---|
| `VITE_MOCK_MODE` | Optional (`true` / `false`) | Set to `true` to run the full UI, 3D scenes, algorithms, and simulated delivery/AI flows locally without AWS credentials |
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini API key read by `memory-gifts` and `memory-wall` Lambdas; never prefixed with `VITE_` |
| `GEMINI_MODEL` | Optional (default `gemini-2.5-flash`) | Configures the Gemini model used when `GEMINI_API_KEY` is provided |

### Local Demo Mode Setup
Create a `.env` file with:
```env
VITE_MOCK_MODE=true
```
No AWS account or Gemini key is required in Demo Mode.

### Live AWS Amplify Gen 2 Mode
1. Configure an AWS CLI profile with permissions to provision Amplify Gen 2 resources.
2. Deploy or start your sandbox (`npx ampx sandbox --once`), which generates `amplify_outputs.json`:
   ```powershell
   npx.cmd ampx sandbox --once
   ```
3. Optionally export `GEMINI_API_KEY` and `GEMINI_MODEL` in your environment before running the sandbox if you want live Gemini generation in `memory-gifts` and `memory-wall`.

---

## 🧪 Testing

Run verification checks across frontend, backend, and automated test suites:

```powershell
npm.cmd run build
npm.cmd run typecheck:backend
npm.cmd test
```

### Verified Test & Build Status
- **Production build (`npm.cmd run build`):** Passed
- **Backend TypeScript check (`npm.cmd run typecheck:backend`):** Passed
- **Automated suite (`npm.cmd test`):** **12 test files passed (12), 49 tests passed (49)**

Included test suites cover:
- Constraint matching & dropout repair (`drawAlgorithm.test.ts`, `repairAlgorithm.test.ts`, `smartDrawDemo.test.tsx`)
- Privacy boundaries, authorization & Santa letter lifecycle (`privacyAndNotes.test.ts`, `extendedFeatures.test.tsx`)
- Mystery Identity Detective (`mysteryDetective.test.tsx`)
- Memory-Based Gift Suggestions (`memoryGifts.test.tsx`)
- Secret Santa Memory Wall (`memoryWall.test.tsx`)
- Gift Delivery Tracker (`deliveryTracker.test.tsx`)
- In-App Notification Center (`notificationCenter.test.tsx`)
- UI forms & 3D timeline hooks (`forms.test.tsx`, `useIntroTimeline.test.ts`)

---

## 📁 Project Structure

```text
winter-hack/
├── amplify/
│   ├── auth/                      # Amazon Cognito user pool & password policy
│   ├── data/                      # Amplify Data models (Exchange, Participant, Wishlist, ForbiddenPair, AuditLog, GiftQuestion)
│   ├── functions/
│   │   ├── create-exchange/       # Exchange creation & organizer setup
│   │   ├── join-exchange/         # Invite validation & participant registration
│   │   ├── run-draw/              # Constraint-based assignment generation
│   │   ├── handle-dropout/        # Minimum-change late dropout repair
│   │   ├── get-my-assignment/     # Participant-scoped assignment lookup
│   │   ├── get-recipient-wishlist/# Santa wishlist view & bought-item checklist
│   │   ├── list-members/          # Host vs. sanitized guest member roster
│   │   ├── save-gift-note/        # Santa letter persistence
│   │   ├── open-gifts/            # Host gift-reveal authorization
│   │   ├── get-my-gift-note/      # Recipient post-reveal letter retrieval
│   │   ├── send-thank-you/        # Thank-you notes & moderation reporting
│   │   ├── mystery-detective/     # Clue schedule, guess validation & stats
│   │   ├── memory-gifts/          # Memory CRUD & Gemini/demo suggestion engine
│   │   ├── memory-wall/           # S3 uploads, reactions, comments, moderation & story album
│   │   ├── delivery-tracker/      # 6-stage tracking, organizer center & confirmation
│   │   └── shared/                # Shared types, Zod validation, algorithms, DDB & security helpers
│   └── backend.ts                 # CDK stacks, KMS encryption, IAM least-privilege grants & API routes
├── docs/                          # ARCHITECTURE.md, DRAW_ALGORITHM.md, GIFT_NOTES.md, SECURITY.md
├── src/
│   ├── components/
│   │   ├── delivery/              # DeliveryMap (Leaflet), DeliveryTimeline
│   │   ├── exchange/              # GroupMembersPanel, SantaLetterEditor, MyGiftRevealPanel
│   │   ├── forms/                 # CreateExchangeWizard, WishlistEditor, AnonymousQaPanel
│   │   ├── landing/               # Marketing/hero/FAQ/SmartDrawDemo sections
│   │   ├── layout/                # Navbar, NotificationCenter, ElfTour, ErrorBoundary
│   │   ├── memories/              # MemoryForm, MemoryGiftCard, MemoryScrapbookCard
│   │   ├── memory-wall/           # MemoryWallCard, MemoryWallForm, MemoryWallLightbox, ChristmasStoryAlbumModal
│   │   ├── mystery/               # ClueTimeline, GuessChallengePanel, MysteryOrganizerPanel
│   │   ├── three/                 # SceneCanvas lazy Three.js wrapper
│   │   └── ui/                    # Reusable Radix/Tailwind primitives
│   ├── hooks/                     # Countdown, intro timeline, lite mode & reduced motion hooks
│   ├── lib/                       # Unified api client, amplifyClient, mockEngine, audio & utilities
│   ├── pages/                     # Route pages (Landing, Auth, Dashboard, ExchangeAdmin, Wishlist, MyDraw, MysteryDetective, MemoriesMoments, MemoryWall, GiftDeliveryTracker, OrganizerDeliveryDashboard)
│   ├── routes/                    # React Router route configuration
│   ├── store/                     # Zustand app & notification state store
│   └── three/                     # Three.js scenes (Village, Santa, Sleigh, MysteryRevealScene, DeliveryArrivalScene)
├── tests/                         # 12 Vitest unit, property-based & UI test suites
├── .env.example                   # Sample environment variables (safe template)
├── amplify.yml                    # AWS Amplify build & deploy specification
└── vite.config.ts                 # Vite & Vitest configuration
```

---

## 🛡️ Privacy and Security

- **Isolated KMS-Encrypted Private Tables:** Secret Santa pairings (`AssignmentTable`), Santa letters (`GiftNoteTable`), `MysteryTable`, `MemoryTable`, `MemoryWallTable`, and `DeliveryTable` are excluded from client AppSync schemas and stored in a dedicated CDK stack encrypted with customer-managed KMS keys and key rotation enabled.
- **Zero Pairing Leakage:** Organizers can view member readiness and delivery progress (`Secret Santa Dispatch Hub (Protected)` / `Anonymous Secret Santa`), never who is matched to whom or private Santa letter text.
- **Server-Side Authorization & Cognito JWT:** Backend Lambdas derive the caller identity exclusively from verified Cognito `sub` claims rather than trusting client-supplied IDs, enforcing strict role checks (`GIVER`, `RECIPIENT`, `ORGANIZER`).
- **Memory & Identity Protection:** Memory-Based Gift Suggestions expose only approved themes/recommendations to the assigned Santa while keeping personal memories private. Mystery Detective strips Santa names and email prefixes from generated clues and locks giftee/Santa reveal until solved or authorized.
- **Abuse & Secret Controls:** Request validation with Zod, HTML/control-character sanitization (`sanitizePlainText`), API Gateway throttling, Lambda rate limits, zero-PII logging, and strict `.gitignore` exclusion of `.env` and `amplify_outputs.json`.

---

## 🗺️ Future Improvements

*(Planned enhancements — not yet implemented)*

- External commercial courier webhook / carrier API integration (e.g., AfterShip, Shippo, or EasyPost) to feed real parcel scans into `LIVE_CARRIER` tracking records.
- Persistent DynamoDB storage and WebSocket / push delivery for cross-device real-time in-app notifications in AWS deployments.
- Multi-group tournament brackets and automated recurring annual exchange archiving.
- Image compression / thumbnail Lambda pipeline for high-resolution Memory Wall uploads.

---

## 🤝 Contributing

Contributions are welcome! To contribute:

1. **Fork** the repository on GitHub.
2. **Create a feature branch** from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes** and follow existing ESLint/Prettier conventions.
4. **Run all verification checks** locally:
   ```powershell
   npm.cmd run build
   npm.cmd run typecheck:backend
   npm.cmd test
   ```
5. **Commit cleanly** without `.env` or secret files and **open a Pull Request** targeting `main`.

---

## 📄 License

No `LICENSE` file is currently included in this repository. Licensing terms have not yet been specified by the project owner.

---

## 📬 Contact and Project Information

- **GitHub Repository:** https://github.com/Sreehasa123/winter-hack
- **Project Owner / GitHub:** `Sreehasa123`
