# Security & Privacy Threat Model

## What Can the Host (Organizer) See?

**Answer: All members and boolean status flags, never pairings or Santa letter text.**

- **Can see:** Member names, cities, emails, join times, member status (`INVITED | JOINED | ACTIVE | DROPPED`), `wishlistReady` (`true/false`), `letterWritten` (`true/false`), and non-identifying `AuditLog` entries (`DRAW_COMPLETED`, `DROPOUT_REPAIRED`, `GIFTS_OPENED`, `MESSAGE_REPORTED`).
- **Cannot see:** Who drew whom, any participant's outgoing/incoming `GiftNote` text, or who sent an anonymous Q&A / thank-you / abuse report.

## Architectural Controls

1. **No Direct Client Access to `AssignmentTable` or `GiftNoteTable`:**
   - Both tables are excluded from `amplify/data/resource.ts` (AppSync) and provisioned in `SecretAssignmentStack` with Customer-Managed KMS encryption (`enableKeyRotation: true`).
   - Only scoped Lambdas (`run-draw`, `get-my-assignment`, `handle-dropout`, `get-recipient-wishlist`, `save-gift-note`, `get-my-gift-note`, `send-thank-you`) hold IAM permissions to access them.
2. **JWT Identity Enforcement:**
   - Every HTTP API route uses an Amazon Cognito `HttpUserPoolAuthorizer`. Lambda handlers read `event.requestContext.authorizer.jwt.claims.sub` and never accept `giverId` or `receiverId` from client payloads.
3. **Authorization Matrix:**
   - **Host-only (`list-members` full view, `open-gifts`, `run-draw`, `handle-dropout`, `transfer-organizer`):** Returns status/counts only (`{ success, affectedCount, drawVersion }`).
   - **Giver-only (`get-my-assignment`, `get-recipient-wishlist`, `save-gift-note`):** Server looks up `Key: { exchangeId, giverId: caller.userId }` directly from `AssignmentTable`; returns `403` for everyone else including the host.
   - **Recipient-only (`get-my-gift-note`, `send-thank-you`):** Blocked before `REVEAL_OPEN` (or scheduled `revealOpenAt`). Strips `giverId` and giver name when `signatureMode === 'ANONYMOUS'`.
4. **Input Sanitization, Rate Limiting & Abuse Controls:**
   - All request bodies are validated with strict `zod` schemas, and user-authored text (wishlists, Santa letters, Q&A, thank-you notes) passes through `sanitizePlainText` (stripping HTML/script tags and control characters).
   - API Gateway HTTP API enforces stage throttling (`50 req/s`, `100 burst`), and Lambdas enforce per-user rate limits on `create-exchange`, `join-exchange`, `save-gift-note`, `qa`, `thank-you`, and `report`.
   - Invite codes carry ~60 bits of cryptographic entropy and can be rotated/revoked anytime.
5. **Zero-PII Logging:**
   - Powertools logs and `AuditLog` entries record only `exchangeId`, `drawVersion`, and counts—never emails, names, pairings, or letter text.
