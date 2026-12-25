# Security Specification: Sektion Null — Metro Physics

## 1. Data Invariants
1. Every document in `/users/{userId}` belongs strictly to the authenticated user whose `request.auth.uid == userId`, with `uid` matching `request.auth.uid` and immutable `createdAt`.
2. Users can only create or update their own `/users/{userId}` and `/leaderboard/{userId}` documents when `request.auth != null` and `request.auth.token.email_verified == true`.
3. Server timestamps (`request.time`) are strictly enforced on `createdAt` (creation) and `updatedAt` (creation & update).
4. Bounded arrays (`completedLevels <= 20`, `trophies <= 30`, `unlockedGadgets <= 10`) and bounded string sizes prevent resource exhaustion attacks.
5. Public `/leaderboard/{userId}` contains zero PII (no email, phone, or address) and validates `resource.data` invariants on `list` queries.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/user123` -> `PERMISSION_DENIED`
2. Authenticated user A reading `/users/userB` -> `PERMISSION_DENIED`
3. Unverified email user writing `/users/userA` -> `PERMISSION_DENIED`
4. Shadow field injection (`isAdmin: true`) on `/users/userA` -> `PERMISSION_DENIED`
5. Spoofed `uid` mismatch (`uid: "other"`) on `/users/userA` -> `PERMISSION_DENIED`
6. Fake client `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
7. Mutating immutable `createdAt` or `uid` on update -> `PERMISSION_DENIED`
8. Oversized `displayName` (> 40 chars) or invalid `preferredTheme` -> `PERMISSION_DENIED`
9. Unbounded `trophies` array (> 30 items) -> `PERMISSION_DENIED`
10. Invalid document ID (`../hack` or > 128 chars) -> `PERMISSION_DENIED`
11. User A overwriting User B's `/leaderboard/userB` entry -> `PERMISSION_DENIED`
12. Negative or out-of-bounds score (`score: -500`) on `/leaderboard/userA` -> `PERMISSION_DENIED`
