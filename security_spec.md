# Security Specification — Mundo Desportivo

## 1. Data Invariants
1. **Strict Owner Isolation**: Every user profile (`/users/{userId}`) and every sports universe (`/users/{userId}/worlds/{worldId}`) and subcollection (`competitions`, `teams`, `editions`, `news`) is private and accessible exclusively by `request.auth.uid == userId`.
2. **PII Protection**: Email addresses exist only inside `/users/{userId}` and can never be read or listed by any other authenticated or unauthenticated client.
3. **Master Gate Sync**: Every subcollection write (`competitions`, `teams`, `editions`, `news`) verifies that the parent world document exists and belongs to `request.auth.uid`.
4. **Immutable Ownership & Timestamps**: `uid` / `ownerId` and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must match `request.time`.
5. **Bounded Payloads & IDs**: All path IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` chars. No arbitrary shadow fields are allowed on create or update.

## 2. The "Dirty Dozen" Attack Payloads (All MUST return PERMISSION_DENIED)
1. Unauthenticated read of `/users/userA`.
2. User B reading `/users/userA` (PII leak attempt).
3. User B listing `/users/userA/worlds`.
4. User A creating `/users/userA` with `{ uid: "userB", ... }` (identity spoofing).
5. User A creating `/users/userA` with extra ghost field `{ isAdmin: true }` (shadow field / privilege escalation).
6. User A updating `/users/userA` to change `createdAt` or `uid` (immortal field mutation).
7. User A creating `/users/userA/worlds/default` with client-forged `createdAt: "2020-01-01T00:00:00Z"` (timestamp spoofing).
8. User A creating `/users/userA/worlds/default/competitions/petalas` with `ownerId: "userB"` (relational spoofing).
9. User A creating `/users/userA/worlds/nonexistent/teams/t1` (orphan subcollection write without parent world).
10. User A updating `/users/userA/worlds/default/editions/petalas-2026` with invalid ID containing `$` or `> 128` chars (ID poisoning).
11. User A writing `/users/userA/worlds/default` with `hiddenAutoNewsIds` list length `> 200` (array exhaustion).
12. User A writing `/users/userA/worlds/default/news/n1` with non-map `payload: "string"` (value poisoning).
13. Regular user writing `/admins/{uid}` to self-assign moderator privileges (privilege escalation).
14. Unverified user with spoofed email `vdb2sports1@gmail.com` (`email_verified: false`) writing `/public_world/main` (email spoofing).
15. Non-moderator signed-in user (including other verified accounts) updating or deleting `/public_world/main/teams/t1` (unauthorized public mutation).
16. Moderator writing `/public_world/main/competitions/c1` with `publishedBy` set to another UID or missing `request.time` (integrity violation).
17. User B editing `/profiles/userA` or listing `/profiles` to scrape users (profile hijacking / scraping).
18. User A writing `/profiles/userA` with `workHistory` length `> 25`, `socialLinks` length `> 6`, or shadow RBAC field `isModerator: true`.

## 3. Exclusive Moderator & Public Profile Invariants
1. **Exclusive Verified Moderator Gate**: `isModerator()` strictly requires `request.auth != null && request.auth.token.email_verified == true && request.auth.token.email == 'vdb2sports1@gmail.com'`. No other account can modify `/public_world`.
2. **No Self-Assigned Roles**: `/admins/{adminUid}` denies all client writes (`create`, `update`, `delete`).
3. **Public Read / Moderator Write**: `/public_world/{worldId}` and its subcollections contain zero PII and are readable by any visitor (`get`, `list`), while writes are strictly gated by `isModerator()`, `isValidId()`, validation blueprint helpers, parent existence (`exists()`), and server timestamps (`request.time`).
4. **Non-PII Public Profiles**: `/profiles/{userId}` omits email and strictly enforces owner-only writes, bounded lists (`socialLinks <= 6`, `workHistory <= 25`), bounded base64/URL strings (`<= 200000` chars), and immutable `uid` + `createdAt`. `allow list: if false;` prevents user enumeration.

