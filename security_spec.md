# Security Specification — Sri Shambhavi UPVC Quote Studio

## 1. Data Invariants
1. **Strict Owner Isolation (PII Protection):** `company settings`, `quotations` (which contain customer names, phone numbers, and site addresses), and `quotation items` are stored under `/users/{userId}/...` and are readable/writable strictly by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Master Gate on Subcollections:** Every write or delete to `/users/{userId}/quotations/{quoteId}/items/{itemId}` checks the parent quotation document via `get()` to verify ownership and that the parent quotation is not in a terminal state (`accepted` or `cancelled`).
3. **Immutable Ownership & Timestamps:** `ownerId`, `quoteId`, and `createdAt` can never be changed after creation. `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
4. **Strict Keys & Typed Bounds:** All document writes require exact allowed keys via `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, numeric range bounds, enum checks, and `.size()` limits on every string field.
5. **Path ID Poisoning Guard:** All document IDs (`userId`, `quoteId`, `itemId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars) on single-document operations.
6. **Terminal State Locking:** Quotations in `accepted` or `cancelled` state cannot be updated in-place (users duplicate into a new draft for revisions).

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated read of quotations:** Anonymous request to `GET /users/u1/quotations/q1` -> `PERMISSION_DENIED`.
2. **Cross-user PII snooping:** Authenticated user `u2` reads `GET /users/u1/quotations/q1` -> `PERMISSION_DENIED`.
3. **Unverified email access:** User `u1` with `email_verified: false` writes `settings` -> `PERMISSION_DENIED`.
4. **Owner spoofing on create:** User `u1` creates quotation with `ownerId: "u2"` -> `PERMISSION_DENIED`.
5. **Shadow ghost field on create:** User `u1` creates quotation with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Shadow ghost field on update:** User `u1` updates quotation with `affectedKeys` containing `role` -> `PERMISSION_DENIED`.
7. **ID poisoning attack:** User `u1` writes `/users/u1/quotations/bad$id!with*symbols` -> `PERMISSION_DENIED`.
8. **Value poisoning on dimensions:** User `u1` creates item with `widthMm: 999999` or string `"1200"` -> `PERMISSION_DENIED`.
9. **Client timestamp forgery:** User `u1` creates quotation with `createdAt` in the past instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
10. **Immutable ownerId tampering:** User `u1` updates quotation attempting to change `ownerId` -> `PERMISSION_DENIED`.
11. **Terminal state mutation:** User `u1` attempts to edit `subtotal` or `status` of an `accepted` quotation -> `PERMISSION_DENIED`.
12. **Orphaned item creation:** User `u1` writes `/users/u1/quotations/nonexistent/items/i1` -> `PERMISSION_DENIED`.
