/**
 * Declarative security test cases aligned with security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  { id: 1, name: 'Cross-user profile read', operation: 'get', path: '/users/userA', expected: 'PERMISSION_DENIED', rationale: 'PII strictly isolated to owner or verified active admin.' },
  { id: 2, name: 'Non-admin user list scraping', operation: 'list', path: '/users', expected: 'PERMISSION_DENIED', rationale: 'Only isAdmin() may list user profiles.' },
  { id: 3, name: 'Self-assigned admin role on signup', operation: 'create', path: '/users/userB', expected: 'PERMISSION_DENIED', rationale: 'Without a matching admin invite, role must be user and status active.' },
  { id: 4, name: 'Forged invite claim', operation: 'create', path: '/users/userB', expected: 'PERMISSION_DENIED', rationale: 'Invite email must match request.auth.token.email.lower() and exact role/status.' },
  { id: 5, name: 'Non-super-admin manual user create', operation: 'create', path: '/users/invited-123', expected: 'PERMISSION_DENIED', rationale: 'Only isSuperAdmin() may manually create pending users or invites.' },
  { id: 6, name: 'Non-super-admin user delete', operation: 'delete', path: '/users/userA', expected: 'PERMISSION_DENIED', rationale: 'Only isSuperAdmin() may delete non-super-admin user docs.' },
  { id: 7, name: 'Super admin demotion or delete', operation: 'delete', path: '/users/superAdminUid', expected: 'PERMISSION_DENIED', rationale: 'Super admin account cannot be demoted, suspended, or deleted.' },
  { id: 8, name: 'Invite list scraping', operation: 'list', path: '/userInvites', expected: 'PERMISSION_DENIED', rationale: 'Only isAdmin() may list /userInvites.' },
  { id: 9, name: 'Non-admin global settings write', operation: 'update', path: '/appSettings/global', expected: 'PERMISSION_DENIED', rationale: 'Only isAdmin() may write /appSettings/global.' },
  { id: 10, name: 'Identity spoofing on ebook create', operation: 'create', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'ownerId must equal request.auth.uid.' },
  { id: 11, name: 'Suspended user ebook write', operation: 'create', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'isActiveAccount() blocks writes by suspended accounts.' },
  { id: 12, name: 'Orphan chapter create', operation: 'create', path: '/ebooks/nonexistent/chapters/c1', expected: 'PERMISSION_DENIED', rationale: 'isEbookOwner verifies parent exists.' },
  { id: 13, name: 'Username list scraping', operation: 'list', path: '/usernames', expected: 'PERMISSION_DENIED', rationale: 'Only exact get by valid usernameKey is allowed.' },
  { id: 14, name: 'Username hijack or overwrite', operation: 'update', path: '/usernames/budi_penulis', expected: 'PERMISSION_DENIED', rationale: 'Username documents are immutable and profile claim checks ownsUsername().' },
  { id: 15, name: 'Unverified email/password workspace write', operation: 'create', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'isVerified() requires email_verified == true for workspace and admin access.' },
];

