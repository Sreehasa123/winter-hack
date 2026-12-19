# Security & Privacy Threat Model

## What Can the Organizer See?

**Answer: Nothing about pairings (except their own single match).**

1. **No Direct Client Access to `AssignmentTable`:** `AssignmentTable` is omitted from `amplify/data/resource.ts` (AppSync) and provisioned in an isolated CDK stack (`SecretAssignmentStack`) with KMS encryption at rest (`enableKeyRotation: true`). Only `run-draw`, `get-my-assignment`, `handle-dropout`, and `get-recipient-wishlist` Lambdas hold IAM permissions to read/write it.
2. **JWT Identity Enforcement:** Every HTTP API route uses an Amazon Cognito `HttpUserPoolAuthorizer`. Lambda handlers read `event.requestContext.authorizer.jwt.claims.sub` and never trust user IDs supplied in JSON payloads.
3. **Authorization Matrix:**
   - **Organizer-only:** `PUT /forbidden-pairs`, `POST /rotate-invite`, `POST /draw`, `POST /dropout`, `POST /notify`. Even on `POST /draw` and `POST /dropout`, the response contains only status/counts (`{ success, affectedCount, drawVersion }`), never `assignments`.
   - **Participant-only (self):** `GET /assignment` returns only `Key: { exchangeId, giverId: caller.userId }`. `GET /recipient-wishlist` reads `AssignmentTable` for `caller.userId` first and returns only that recipient's wishlist.
   - **Anonymous Q&A (`GiftQuestion`):** Stores `recipientId` and `questionText` without persisting `giverId` to the recipient view, preserving Santa anonymity.
4. **Input Validation & Abuse Controls:**
   - All request bodies and path params are validated with strict `zod` schemas.
   - API Gateway HTTP API enforces stage throttling (`50 req/s`, `100 burst`), and Lambdas enforce per-user rate limits on `create-exchange` and `join-exchange`.
   - Invite codes use 12 characters from a 32-symbol unambiguous alphabet (~60 bits of cryptographic entropy) and can be rotated/revoked anytime.
5. **Zero-PII Logging:** Lambda Powertools logs record `exchangeId`, `drawVersion`, and `affectedCount`—never participant emails, names, or pairing edges. Access logs are encrypted with KMS and retained for 30 days.
6. **Hardened Auth:** Unauthenticated Cognito guest identities are explicitly disabled (`cfnIdentityPool.allowUnauthenticatedIdentities = false`) with a 10+ character mixed-case/number/symbol password policy.
