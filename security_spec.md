# Security Specification — NaskahKit Firestore Rules

## 1. Data Invariants
1. **User Isolation (PII Protection):** `users/{userId}` contains email and profile data; only the authenticated verified owner (`request.auth.uid == userId`) can read, create, or update their own profile.
2. **Project Ownership:** Every `ebooks/{ebookId}` document has an immutable `ownerId` matching `request.auth.uid`. Only the owner can `get`, `list`, `create`, `update`, or `delete`.
3. **Chapter Relational Sync (Master Gate):** Every `ebooks/{ebookId}/chapters/{chapterId}` document must belong to an existing parent `ebooks/{ebookId}` whose `ownerId == request.auth.uid`, and `chapter.ebookId == ebookId`, `chapter.ownerId == request.auth.uid`.
4. **Immutable Fields:** `uid`, `ownerId`, `ebookId`, and `createdAt` can never be altered after creation.
5. **Strict Server Timestamps:** `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
6. **Bounded Payloads:** All string fields enforce `.size()` limits synced with `firebase-blueprint.json`, and all lists enforce `.size() <= MAX`.
7. **Verified Email Gate:** Standard writes require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-user profile read:** User B tries `GET /users/userA`. Expected: `PERMISSION_DENIED`.
2. **Identity spoofing on ebook create:** User A creates `/ebooks/e1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Shadow field injection on ebook create:** User A creates `/ebooks/e1` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
4. **Unverified email write:** User with `email_verified: false` creates `/ebooks/e1`. Expected: `PERMISSION_DENIED`.
5. **ID poisoning:** User A creates `/ebooks/bad$id!with*symbols`. Expected: `PERMISSION_DENIED`.
6. **Client-forged timestamp:** User A creates `/ebooks/e1` with `createdAt` set to a past date. Expected: `PERMISSION_DENIED`.
7. **Owner reassignment on update:** User A updates `/ebooks/e1` changing `ownerId` to `"userB"`. Expected: `PERMISSION_DENIED`.
8. **Shadow field update:** User A updates `/ebooks/e1` adding `plan: "enterprise"`. Expected: `PERMISSION_DENIED`.
9. **Value poisoning:** User A updates `/ebooks/e1` setting `selectedTitle` to a 500-char string or boolean. Expected: `PERMISSION_DENIED`.
10. **Blanket list query:** User B runs `LIST /ebooks` without `where('ownerId', '==', 'userB')`. Expected: `PERMISSION_DENIED`.
11. **Orphan chapter create:** User A creates `/ebooks/nonexistent/chapters/c1`. Expected: `PERMISSION_DENIED`.
12. **Cross-owner chapter tamper:** User B writes `/ebooks/userA_book/chapters/c1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
