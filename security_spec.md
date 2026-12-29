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
