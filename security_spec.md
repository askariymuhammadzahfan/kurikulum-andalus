# Security Specification — Administrasi Pelanggaran Seragam Al Andalus

## 1. Data Invariants

1. **Identity & Verification**: Every write operation requires an authenticated user with `request.auth.token.email_verified == true`.
2. **Owner Integrity**: Every `Student` and `UniformViolation` record carries an immutable `ownerId` strictly equal to `request.auth.uid` on creation.
3. **PII Isolation**: User email addresses are stored exclusively inside `/users/{userId}` and readable only by `isOwner(userId)` or `isAdmin()`. Shared records (`/students`, `/violations`) never expose email addresses or phone numbers.
4. **Role Escalation Prevention**: Non-admin users can never create or update their `role` to `'admin'`, nor can they write to `/admins` or `/teachers`.
5. **Violation Integrity**: Every `UniformViolation` must have `tanggal` matching `^\d{4}-\d{2}-\d{2}$`, at least one violation checked (`jumlahPelanggaran >= 1 && jumlahPelanggaran <= 5`), and server-enforced timestamps (`createdAt == request.time`, `updatedAt == request.time`).
6. **Terminal State Locking**: Once a violation reaches `status == 'selesai'`, non-admin users cannot edit or revert it. Only `isAdmin()` can reopen or modify completed records.
7. **Strict Keys & Bounds**: Every collection enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` per action branch on update, and `.size()` bounds on every string.
8. **Secure List Queries**: No blanket `allow list: if isSignedIn();`. List queries explicitly enforce `isAdmin() || isAuthorizedTeacher() || existing().ownerId == request.auth.uid` on `/students` and `/violations`, and `isAdmin()` on `/users` and `/teachers`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Shadow Field Injection on Violation Create**:
   `{ ...validViolation, isVerified: true }` -> **DENIED** (`keys().hasOnly(...)`)
2. **Identity Spoofing on Violation Create**:
   `{ ...validViolation, ownerId: "other-user-uid" }` -> **DENIED** (`data.ownerId == request.auth.uid`)
3. **Self-Assigned Admin Role on User Profile Create**:
   `{ uid: attackerUid, displayName: "Attacker", email: "a@b.com", role: "admin", createdAt: serverTime, updatedAt: serverTime }` -> **DENIED** (only bootstrapped verified admin can hold `'admin'`)
4. **Email Spoofing Without Verification**:
   Auth token `{ email: "askariymuhammadzahfan@gmail.com", email_verified: false }` attempting admin write -> **DENIED** (`email_verified == true`)
5. **ID Poisoning on Student Path**:
   Writing to `/students/bad$id!with/spaces` or a 200-char document ID -> **DENIED** (`isValidId(studentId)`)
6. **Value Poisoning on Reason Field**:
   `{ ...validViolation, a1_seragamAtas: "x".repeat(500) }` -> **DENIED** (`maxLength: 300`)
7. **Zero-Violation Log**:
   `{ ...validViolation, v1_seragamAtas: false, ..., jumlahPelanggaran: 0 }` -> **DENIED** (`jumlahPelanggaran >= 1 && jumlahPelanggaran <= 5`)
8. **Forged Client Timestamp**:
   `{ ...validViolation, createdAt: "2020-01-01T00:00:00Z" }` -> **DENIED** (`incoming().createdAt == request.time`)
9. **Immutable Owner Mutation on Update**:
   Updating `/violations/{id}` with `{ ownerId: "someone-else" }` -> **DENIED** (`incoming().ownerId == existing().ownerId`)
10. **Terminal State Bypass on Completed Violation**:
    Non-admin updating a violation where `existing().status == 'selesai'` -> **DENIED** (terminal state lock)
11. **Unauthorized Teacher Self-Registration**:
    Non-admin writing to `/teachers/{attackerUid}` -> **DENIED** (`isAdmin()`)
12. **Blanket User PII Read**:
    Non-admin calling `get /users/{otherUid}` or `list /users` -> **DENIED** (`isOwner(userId) || isAdmin()`)
