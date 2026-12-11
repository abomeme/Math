# Security Specification — Interactive Math Academy (أكاديمية الرياضيات التفاعلية)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Any path not explicitly matched is denied for both read and write.
2. **Lesson Publishing Integrity**: Only verified teachers (`isAdmin()`) may create, update, or delete documents in `/lessons/{lessonId}`. Every lesson must adhere strictly to allowed keys, valid `stageId` enum, bounded string lengths, valid `authorUid == request.auth.uid`, and server timestamps (`request.time`).
3. **Public Curriculum Read Boundary**: Students may only read lessons where `resource.data.isPublished == true`. Unpublished drafts are restricted to verified teachers (`isAdmin()`).
4. **Immutable Audit Fields**: Once created, a lesson's `createdAt` and `authorUid` cannot be modified.
5. **Anonymous Presence Isolation**: `/presence/{sessionId}` stores zero PII (no names, emails, or device identifiers). Document ID must strictly match `^stu_[a-zA-Z0-9_\-]+$` and equal `data.sessionId`, with `lastActive == request.time`.
6. **Monotonic Install Counter**: `/stats/{statId}` only allows the singleton ID `academy`. Creation requires `installCount == 1`, and updates may only increment `installCount` by exactly `+1` with `updatedAt == request.time`.
7. **Admin Privilege Protection**: Clients can never write to `/admins/{adminId}` to escalate privileges.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Lesson Creation**: Unauthenticated client creates `/lessons/fake_1`.
2. **Unverified Admin Email Spoof**: User with email `mf39343934@gmail.com` and `email_verified: false` creates `/lessons/spoof_1`.
3. **Shadow Field Injection on Lesson**: Verified admin creates `/lessons/shadow_1` with an extra field `isOfficialOverride: true`.
4. **Oversized Lesson Payload**: Verified admin creates `/lessons/huge_1` with `content` exceeding 12,000 characters.
5. **Client Timestamp Forgery**: Verified admin creates `/lessons/time_1` with a past client-supplied `createdAt`.
6. **Immutable Field Tampering**: Verified admin updates `/lessons/valid_1` changing `authorUid` or `createdAt`.
7. **Unpublished Draft Scraping**: Unauthenticated student reads `/lessons/draft_1` where `isPublished == false`.
8. **Presence ID Poisoning**: Client writes `/presence/../../../../etc` or a 200-char ID not matching `^stu_[a-zA-Z0-9_\-]+$`.
9. **Presence PII Injection**: Client creates `/presence/stu_abc123456789` containing an extra `studentName` or `email` field.
10. **Stats Arbitrary Counter Jump**: Client updates `/stats/academy` setting `installCount: existing + 9999`.
11. **Stats Wrong Document ID**: Client creates `/stats/rogue_counter` with `installCount: 1`.
12. **Self-Assigned Admin Escalation**: Authenticated student writes `/admins/{theirUid}` with `{ role: "admin" }`.
