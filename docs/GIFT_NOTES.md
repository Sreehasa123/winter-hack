# Santa Letters (`GiftNote`) Lifecycle & Privacy

## Overview

When the organizer opens gifts on exchange day (`REVEAL_OPEN`), each recipient receives a festive Santa letter written by the friend who drew them—displayed on animated parchment stationery with a wax seal.

## Data Storage & Isolation

- Stored in an isolated, KMS-encrypted DynamoDB table (`GiftNoteTable`) with partition key `exchangeId`, sort key `giverId`, and GSI `giftNoteByReceiver` (`exchangeId`, `receiverId`).
- **Not exposed to AppSync/clients.** Only Lambdas (`save-gift-note`, `get-my-gift-note`, `send-thank-you`, `handle-dropout`) can access `GiftNoteTable`.

## Lifecycle

1. **Before `REVEAL_OPEN` (status `DRAWN`):**
   - Giver A opens **My Draw → Write Letter** (`save-gift-note`).
   - Lambda looks up A's `receiverId` server-side from `AssignmentTable`, sanitizes `body` (max 600 chars) and `giftDescription`, enforces the exchange's `letterSignaturePolicy` (`GIVER_CHOICE | ALWAYS_ANONYMOUS | ALWAYS_REVEAL`), saves the note, and sets `Participant.letterWritten = true`.
   - Receiver B sees a locked wrapped gift (`get-my-gift-note` returns `403`).
2. **At Reveal (`open-gifts` -> `REVEAL_OPEN` or scheduled `revealOpenAt`):**
   - Further edits in `save-gift-note` are blocked (`403`).
   - Receiver B taps their gift in **My Draw → My Gift** (`get-my-gift-note`), which records `openedAt`, strips `giverId`/name if `signatureMode === 'ANONYMOUS'`, or falls back to `"Merry Christmas! Your Secret Santa picked this with love."` if no letter was written.
3. **Thank-You Reply & Abuse Reporting (`send-thank-you`):**
   - B can send a thank-you reply through the app without exposing anonymous identities, or flag an inappropriate message to the organizer without exposing the sender.
4. **Dropout Repair Interaction (`handle-dropout`):**
   - If A's recipient changes during repair, A's saved `GiftNote` body is cleared (`needsReaddressing = true`, `letterWritten = false`) so A writes a fresh letter for their new giftee.
   - If a dropped participant had an incoming `GiftNote`, it is deleted. Unaffected givers keep their notes untouched.
