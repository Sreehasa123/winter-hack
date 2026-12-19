# Secret Santa, Sorted

Run a cross-city Christmas gift exchange with off-limits pairs, private wishlists, a snowy interactive 3D village, and **zero-leak late dropout repair** — built on **AWS Amplify Gen 2**, **Amazon Cognito**, **AWS Lambda**, **Amazon DynamoDB**, **Amazon SES**, and **Amazon CloudWatch**.

## Architecture

```mermaid
flowchart LR
  Browser["React 18 + Three.js / R3F"] -->|HTTPS| Amplify["AWS Amplify Hosting"]
  Browser -->|Email Auth / JWT| Cognito["Amazon Cognito"]
  Browser -->|Bearer JWT| HttpApi["API Gateway HTTP API"]
  HttpApi --> Lambdas["7 TypeScript AWS Lambdas"]
  Lambdas --> DataDDB["DynamoDB (Amplify Data)"]
  Lambdas --> AssignDDB["DynamoDB Assignment Table (KMS, No Client Access)"]
  Lambdas --> SES["Amazon SES (+ Sandbox Log Fallback)"]
  Lambdas --> CW["CloudWatch Logs & Powertools Metrics"]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DRAW_ALGORITHM.md](docs/DRAW_ALGORITHM.md), and [docs/SECURITY.md](docs/SECURITY.md) for deep dives.

## Prerequisites

- **Node.js** `20+` (verified on `v26.13.0`) and **npm** `10+`
- **AWS CLI v2** configured with a **non-root** IAM user or IAM Identity Center profile (required only when deploying to AWS)
- *(Optional)* **Amazon SES** verified sender/recipient email in your target region (falls back to structured logs in sandbox mode)

## Quick Start (Local Mock / Demo Mode — No AWS Needed)

Run the full UI, 3D snowy village, sound effects, and real draw/repair algorithms locally:

```bash
npm install
npm run dev:mock
```

Open `http://localhost:5173`. Use the **"View as"** switcher in the top navbar to test Organizer, Multi-City Friends, Draw Animation, 3D Match Reveal, and Late Dropout Repair!

## Running with Live AWS Amplify Gen 2 Sandbox

1. Configure your non-root AWS CLI profile (e.g. `aws login --profile secret-santa-dev`).
2. Copy `.env.example` to `.env` if setting `SES_FROM_EMAIL` / `APP_BASE_URL`.
3. Start the Amplify Gen 2 cloud sandbox (provisions Cognito, DynamoDB, KMS Assignment table, HTTP API, and 7 Lambdas, and generates `amplify_outputs.json`):
   ```bash
   npx ampx sandbox --once
   ```
4. Start the frontend against your live AWS sandbox:
   ```bash
   npm run dev
   ```

## Deploying to AWS Amplify Hosting

1. Push this repository to GitHub (never commit `amplify_outputs.json` or `.env`).
2. Connect the repository in **AWS Amplify Console** (or via AWS CLI `aws amplify create-app` + `AmplifyBackendDeployFullAccess` service role).
3. Amplify uses [amplify.yml](amplify.yml) to run `npx ampx pipeline-deploy` for the backend and `npm run build` for the Vite `dist` bundle.

## Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `VITE_MOCK_MODE` | Frontend build/dev | Set `true` to run locally without `amplify_outputs.json` |
| `SES_FROM_EMAIL` | Backend Lambda env | Verified Amazon SES sender address (defaults to sandbox log fallback) |
| `APP_BASE_URL` | Backend Lambda env | Base URL included in SES notification emails |

## Available Scripts

- `npm run dev` — Start Vite dev server
- `npm run dev:mock` — Start Vite dev server in local demo mode (no AWS backend required)
- `npm run build` — Type-check and build production bundle (`dist/`)
- `npm test` — Run Vitest unit, property-based (`fast-check`), and React Testing Library tests
- `npm run lint` — Run ESLint and Prettier checks
- `npm run typecheck:backend` — Strict TypeScript check on `amplify/` backend
- `npm run sandbox` — Start `npx ampx sandbox`

## Demo Screenshots

- *Snowy 3D Village & Roaming Santa Hero* — *(Add screenshot after deploy)*
- *Create Exchange Wizard & Visual Off-Limits Pair Picker* — *(Add screenshot after deploy)*
- *3D Gift Unwrap Reveal & Recipient Wishlist* — *(Add screenshot after deploy)*
