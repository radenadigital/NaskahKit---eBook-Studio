# Security Specification — NaskahKit Firestore Rules

## 1. Data Invariants
1. **User Isolation & RBAC (PII Protection):** `users/{userId}` contains email and profile data; only the authenticated owner (`request.auth.uid == userId`) or a verified active Admin (`isAdmin()`) can `get`. Only `isAdmin()` can `list` users.
2. **Verified Bootstrapped Super Admin:** Admin Utama (`radena.digital@gmail.com`) is strictly verified with `request.auth.token.email_verified == true`.
3. **Manual User CRUD (Super Admin Only):** Only Admin Utama can manually create pending user profiles (`invitePending == true`), create/update/delete `/userInvites/{inviteId}`, edit full user metadata (display name, default author name, role, status, internal note, and email for pending invites only), or delete non-super-admin user records.
4. **Safe Invite Claiming:** When a manually added email later signs in via Google, their client may claim only the invite whose `email` matches `request.auth.token.email.lower()`, inheriting the exact `role` and `status` set by Admin Utama (no self-promotion).
5. **Immutable Super Admin & Privilege Separation:** Users can never modify their own `role`, `status`, or `adminNote`. Non-super-admin admins cannot promote/demote roles, delete users, or suspend/demote Admin Utama.
6. **Global Settings Authority:** `/appSettings/global` is readable by signed-in users for studio defaults/banner/maintenance status, and writable strictly by `isAdmin()` with exact `updatedBy == request.auth.uid` and `updatedAt == request.time`.
7. **Project Ownership & Suspension Gate:** Every `ebooks/{ebookId}` document has an immutable `ownerId` matching `request.auth.uid`. Writes require `isActiveAccount()`.
8. **Chapter Relational Sync (Master Gate):** Every `ebooks/{ebookId}/chapters/{chapterId}` document must belong to an existing parent `ebooks/{ebookId}` whose `ownerId == request.auth.uid`, and `chapter.ebookId == ebookId`, `chapter.ownerId == request.auth.uid`.

## 2. Attack Payload Matrix
1. **Cross-user profile read:** User B tries `GET /users/userA`. Expected: `PERMISSION_DENIED`.
2. **Non-admin user list scraping:** Regular User A tries `LIST /users`. Expected: `PERMISSION_DENIED`.
3. **Self-assigned admin role on signup:** User B creates `/users/userB` with `role: "admin"` and no matching invite. Expected: `PERMISSION_DENIED`.
4. **Forged invite claim:** User B tries claiming invite belonging to `other@gmail.com`. Expected: `PERMISSION_DENIED`.
5. **Non-super-admin manual user create:** Regular user or promoted admin tries creating `/users/invited-1` or `/userInvites/hash`. Expected: `PERMISSION_DENIED`.
6. **Non-super-admin user delete:** Regular user or promoted admin tries `DELETE /users/userA`. Expected: `PERMISSION_DENIED`.
7. **Super admin delete or suspension:** Anyone tries deleting/demoting/suspending `radena.digital@gmail.com`. Expected: `PERMISSION_DENIED`.
8. **Invite list scraping:** Regular user tries `LIST /userInvites`. Expected: `PERMISSION_DENIED`.
9. **Non-admin global settings write:** Regular User A updates `/appSettings/global`. Expected: `PERMISSION_DENIED`.
10. **Identity spoofing on ebook create:** User A creates `/ebooks/e1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
11. **Suspended user write:** Suspended User C creates/updates `/ebooks/e1`. Expected: `PERMISSION_DENIED`.
12. **Orphan chapter create:** User A creates `/ebooks/nonexistent/chapters/c1`. Expected: `PERMISSION_DENIED`.
