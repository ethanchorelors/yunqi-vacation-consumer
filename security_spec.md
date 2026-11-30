# Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Binding**: Every document under `/users/{userId}` and its subcollections (`private`, `bookings`, `travelers`, `invoiceTitles`, `butlerRequests`) is owned strictly by `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **PII Isolation**: User email, phone numbers, traveler ID numbers, and tax IDs live exclusively in `/users/{userId}/private/{docId}`, `/users/{userId}/travelers/{travelerId}`, `/users/{userId}/invoiceTitles/{titleId}`, and `/users/{userId}/bookings/{orderId}`—all strictly restricted to `isOwner(userId)` (`get` and `list` included). Public `/packageReviews/{reviewId}` excludes all PII.
3. **Immutable Ownership & Timestamps**: `uid`/`userId` and `createdAt` are immutable once created (`createdAt == request.time` on create; `updatedAt == request.time` on create/update).
4. **Terminal State Locking**:
   - Bookings reaching `cancelled` or `refunded` cannot be mutated further by client SDK writes.
   - Completed bookings may only add or edit `review`, `invoiceRecord`, and `updatedAt`.
   - Butler requests reaching `completed` or `cancelled` are locked against further edits.
5. **Strict Key & Size Bounds**: Every create enforces `hasAll` + `hasOnly` (rejecting ghost fields), every update enforces `affectedKeys().hasOnly(...)` inside named action branches, and every string/list enforces bounded `.size()`.

## 2. The "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Write to User Profile**: `setDoc('/users/u1', { ... })` with `auth == null` -> DENIED.
2. **Unverified Email Write**: `setDoc('/users/u1', { ... })` with `auth.uid == 'u1'` and `email_verified == false` -> DENIED.
3. **Cross-Tenant Booking Spoof**: `setDoc('/users/u2/bookings/ORD-1', { userId: 'u1', ... })` as `u1` -> DENIED.
4. **Ghost Field Injection (Shadow Update)**: `setDoc('/users/u1', { ..., isAdmin: true })` as `u1` -> DENIED (`hasOnly` check).
5. **Oversized ID Poisoning**: `setDoc('/users/u1/bookings/' + 'a'.repeat(200), { ... })` -> DENIED (`isValidId`).
6. **Client Timestamp Forgery**: `setDoc('/users/u1', { ..., createdAt: Timestamp(2020-01-01) })` -> DENIED (`createdAt == request.time`).
7. **Mutating Immutable `createdAt` on Update**: `updateDoc('/users/u1', { pointsBalance: 200, createdAt: request.time })` -> DENIED (`affectedKeys` + immutability).
8. **Cross-User PII Blanket Read**: `getDoc('/users/u2/private/account')` as `u1` -> DENIED.
9. **Terminal Booking State Bypass**: `updateDoc('/users/u1/bookings/ORD-cancelled', { status: 'active' })` when existing status is `cancelled` -> DENIED.
10. **Review Author Impersonation**: `setDoc('/packageReviews/rev-1', { userId: 'u2', isPublic: true, ... })` as `u1` -> DENIED (`incoming().userId == request.auth.uid`).
11. **Non-Public Review Scraping**: `list('/packageReviews')` without `where('isPublic', '==', true)` -> DENIED (`resource.data.isPublic == true`).
12. **Helpful Count Tampering by Non-Author**: `updateDoc('/packageReviews/rev-1', { comment: 'hacked' })` as `u2` on `u1`'s review -> DENIED.
