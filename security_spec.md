# Security Specification — EW Digital Labs Studio Inbox

## 1. Data Invariants

1. **Inquiry Creation**: Anyone may create a document in `/inquiries/{inquiryId}` only if `inquiryId` matches `^[a-zA-Z0-9_\-]+$` (length <= 128), all required keys are present, no shadow keys exist, all string fields obey strict length bounds, `email` matches the email pattern, `projectType` is in the allowlist, `status` is strictly `'new'`, `notes` (if present) is empty string `""`, and both `createdAt` and `updatedAt` equal `request.time`.
2. **Inquiry Privacy (PII Isolation)**: Only a verified Admin (`elishawangana@gmail.com` with `email_verified == true`, or a UID present in `/admins/{uid}`) may `get`, `list`, `update`, or `delete` documents in `/inquiries`.
3. **Inquiry Immutability**: On `update`, only `status`, `notes`, and `updatedAt` may change; `name`, `email`, `projectType`, `message`, `source`, and `createdAt` are immutable, and `updatedAt` must equal `request.time`.
4. **Waitlist Creation**: Anyone may create a document in `/waitlist/{signupId}` only if `signupId` is valid, keys are strictly bounded, `email` matches the email pattern, `productId` is `'digital-control'`, `status` is strictly `'active'`, and timestamps equal `request.time`.
5. **Waitlist Privacy**: Only a verified Admin may `get`, `list`, `update`, or `delete` documents in `/waitlist`.
6. **Admin Collection Lockdown**: `/admins/{adminId}` denies all client read and write operations.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Status Escalation on Inquiry Create**: `{ ..., status: "replied" }` -> **DENY**
2. **Shadow Field Injection on Inquiry Create**: `{ ..., isAdmin: true }` -> **DENY**
3. **Fake Client Timestamp on Inquiry Create**: `{ ..., createdAt: "2020-01-01T00:00:00Z" }` -> **DENY**
4. **Oversized Message Denial-of-Wallet**: `{ ..., message: "A".repeat(3000) }` -> **DENY**
5. **Invalid Project Type Enum**: `{ ..., projectType: "Root Access" }` -> **DENY**
6. **Pre-injected Internal Admin Note**: `{ ..., notes: "Pre-approved" }` -> **DENY**
7. **Unverified Admin Email Spoof on List `/inquiries`**: Auth token `{ email: "elishawangana@gmail.com", email_verified: false }` -> **DENY**
8. **Non-Admin Authenticated User Reading `/inquiries/{id}`**: Auth token `{ uid: "stranger", email: "user@example.com", email_verified: true }` -> **DENY**
9. **Immutable Sender Email Modification on Update**: Admin update modifying `email` field -> **DENY**
10. **Waitlist Invalid Product ID**: `{ email: "a@b.co", productId: "unknown-app", status: "active", ... }` -> **DENY**
11. **Waitlist Unauthenticated List Scrape**: Unauthenticated `list` on `/waitlist` -> **DENY**
12. **Path Variable ID Poisoning**: Creating `/inquiries/invalid space!id` -> **DENY**
