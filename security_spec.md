# WorkPilot AI Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`settings`, `meetings`, `tasks`, `emails`, `reports`, `activity`) is strictly isolated to `userId`.
2. Users cannot read, list, create, update, or delete any document belonging to another `userId`.
3. Every subcollection document must store `userId == request.auth.uid`, require an existing parent `/users/{userId}` document (`exists(...)`), and enforce strict key allowlists (`hasAll` + `hasOnly`).
4. All path IDs (`userId`, `settingId`, `meetingId`, `taskId`, `emailId`, `reportId`, `activityId`) must pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, 1–128 chars).
5. All workspace subcollection reads and mutations (`meetings`, `tasks`, `emails`, `reports`, `activity`) and profile/settings updates require `request.auth.token.email_verified == true`.
6. Timestamps (`createdAt`, `updatedAt`, `timestamp`) must equal `request.time` on creation and `updatedAt == request.time` on update; `createdAt`, `userId`, and `id` remain immutable after creation.
7. Relational Integrity: tasks referencing a non-empty `sourceMeetingId` must verify that `/users/{userId}/meetings/{sourceMeetingId}` exists; email drafts and meeting reports referencing a non-empty `meetingId` must verify that the target meeting exists.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get(/users/userA/meetings/mtg_1)` -> `PERMISSION_DENIED`.
2. **Cross-Tenant List**: User B attempts `list(/users/userA/tasks)` -> `PERMISSION_DENIED`.
3. **Unverified Workspace Write**: User A with `email_verified: false` attempts to create a meeting under `/users/userA/meetings/mtg_1` -> `PERMISSION_DENIED`.
4. **UID Spoofing on Create**: User A creates `/users/userA/tasks/tsk_1` with `userId: "userB"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: User A creates `/users/userA/tasks/tsk_1` with an unexpected `isAdmin: true` field -> `PERMISSION_DENIED`.
6. **PII Leak via Blanket User List**: User B attempts `list(/users)` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: User A attempts to write `/users/userA/tasks/invalid$id!` or a 300-char ID -> `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: User A updates task `tsk_1` and alters `createdAt`, `id`, `sourceMeetingId`, or `userId` -> `PERMISSION_DENIED`.
9. **Timestamp Forgery**: User A creates meeting `mtg_1` with a backdated timestamp (`createdAt != request.time`) -> `PERMISSION_DENIED`.
10. **Orphaned Task Reference**: User A creates task `tsk_1` with `sourceMeetingId: "nonexistent_meeting"` -> `PERMISSION_DENIED`.
11. **Oversized String DoS**: User A submits a 5,000-character `title` on task `tsk_1` -> `PERMISSION_DENIED`.
12. **Array Type/Size Poisoning**: User A submits 20 tags or `[123]` in `tags` on task `tsk_1` -> `PERMISSION_DENIED`.
