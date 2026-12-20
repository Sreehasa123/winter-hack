# Secret Santa, Sorted

Run a cross-city Christmas gift exchange with off-limits pairs, private wishlists, a snowy interactive 3D village, **Santa letters delivered on gift-open day**, and **zero-leak late dropout repair** — built on **AWS Amplify Gen 2**, **Amazon Cognito**, **AWS Lambda**, **Amazon DynamoDB**, **Amazon SES**, and **Amazon CloudWatch**.

## Architecture

```mermaid
flowchart LR
  Browser["React 18 + Three.js / R3F"] -->|HTTPS| Amplify["AWS Amplify Hosting"]
  Browser -->|Email Auth / JWT| Cognito["Amazon Cognito"]
  Browser -->|Bearer JWT| HttpApi["API Gateway HTTP API"]
  HttpApi --> Lambdas["12 TypeScript AWS Lambdas"]
  Lambdas --> DataDDB["DynamoDB (Amplify Data)"]
  Lambdas --> SecretDDB["DynamoDB Assignment & GiftNote Tables (KMS, Lambda-Only)"]
  Lambdas --> SES["Amazon SES (+ Sandbox Log Fallback)"]
  Lambdas --> CW["CloudWatch Logs & Powertools Metrics"]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DRAW_ALGORITHM.md](docs/DRAW_ALGORITHM.md), [docs/GIFT_NOTES.md](docs/GIFT_NOTES.md), and [docs/SECURITY.md](docs/SECURITY.md).

## Key Features

- **Cinematic 3D Opening & Scroll Story:** Sleigh & reindeer arrival, gift-pour physics, floating village gifts, and interactive Smart Draw demo (with Lite mode & `prefers-reduced-motion` support).
- **Live Group Members Panel (`list-members`):** Host sees live join counts, member statuses, emails, wishlist-done, and letter-written (`yes/no`) flags without ever seeing pairings. Participants see a read-only roster without emails.
- **Giftee Wishlist & Private Checklist (`get-recipient-wishlist`):** Only the assigned Secret Santa can view their giftee's wishlist, check off `"Mark as bought"` privately, and see live wishlist/draw updates.
- **Santa Letters (`save-gift-note`, `open-gifts`, `get-my-gift-note`, `send-thank-you`):** Givers write parchment letters (with templates, emojis, and anonymous/revealed signature choice) unlocked only when the host presses **Open the Gifts**, plus in-app thank-you replies and abuse reporting.
- **Zero-Leak Dropout Repair (`handle-dropout`):** Minimally updates affected assignments, clears affected givers' draft letters, and deletes dropped recipients' notes without ever exposing pairs.

## Prerequisites

- **Node.js** `20+` (verified on `v26.13.0`) and **npm** `10+`
- **AWS CLI v2** configured with a **non-root** IAM user or IAM Identity Center profile (required only when deploying to AWS)
- *(Optional)* **Amazon SES** verified sender/recipient email in your target region (falls back to structured logs in sandbox mode)

## Quick Start (Local Mock / Demo Mode — No AWS Needed)

```bash
npm install
npm run dev:mock
```

Open `http://localhost:5173`. Use the **"View as"** switcher in the top navbar on app pages to test Host (`Alex Rivera`) and Participants (`Priya`, `Liam`, `Maya`, `Sam`), run the draw, write a Santa letter, press **Open the Gifts**, unwrap the parchment letter, and test late dropout repair!

## Running with Live AWS Amplify Gen 2 Sandbox

1. Configure your non-root AWS CLI profile (e.g. `aws login --profile secret-santa-dev`).
2. Copy `.env.example` to `.env` if setting `SES_FROM_EMAIL` / `APP_BASE_URL`.
3. Start the Amplify Gen 2 cloud sandbox:
   ```bash
   npx ampx sandbox --once
   ```
4. Start the frontend against your live AWS sandbox:
   ```bash
   npm run dev
   ```

## Available Scripts

- `npm run dev` — Start Vite dev server
- `npm run dev:mock` — Start Vite dev server in local demo mode (no AWS backend required)
- `npm run build` — Type-check and build production bundle (`dist/`)
- `npm test` — Run Vitest unit, property-based (`fast-check`), security/privacy, and React Testing Library tests
- `npm run lint` — Run ESLint and Prettier checks
- `npm run typecheck:backend` — Strict TypeScript check on `amplify/` backend
- `npm run sandbox` — Start `npx ampx sandbox`
