/**
 * Declarative security test cases aligned with security_spec.md ("Dirty Dozen").
 * Run against the Firestore Rules Emulator when @firebase/rules-unit-testing is configured.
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
  { id: 1, name: 'Cross-user profile read', operation: 'get', path: '/users/userA', expected: 'PERMISSION_DENIED', rationale: 'PII strictly isolated to owner.' },
  { id: 2, name: 'Identity spoofing on ebook create', operation: 'create', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'ownerId must equal request.auth.uid.' },
  { id: 3, name: 'Shadow field injection on create', operation: 'create', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'hasOnly blocks extra fields like isAdmin.' },
  { id: 4, name: 'Unverified email write', operation: 'create', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'email_verified must be true.' },
  { id: 5, name: 'ID poisoning', operation: 'create', path: '/ebooks/bad$id!symbols', expected: 'PERMISSION_DENIED', rationale: 'isValidId enforces alphanumeric/hyphen/underscore.' },
  { id: 6, name: 'Client-forged timestamp', operation: 'create', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'createdAt must equal request.time.' },
  { id: 7, name: 'Owner reassignment on update', operation: 'update', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'ownerId is immutable.' },
  { id: 8, name: 'Shadow field update', operation: 'update', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'affectedKeys().hasOnly blocks unknown keys.' },
  { id: 9, name: 'Value poisoning on title', operation: 'update', path: '/ebooks/e1', expected: 'PERMISSION_DENIED', rationale: 'isBoundedString caps selectedTitle at 200 chars.' },
  { id: 10, name: 'Blanket ebook list query', operation: 'list', path: '/ebooks', expected: 'PERMISSION_DENIED', rationale: 'allow list requires resource.data.ownerId == uid.' },
  { id: 11, name: 'Orphan chapter create', operation: 'create', path: '/ebooks/nonexistent/chapters/c1', expected: 'PERMISSION_DENIED', rationale: 'isEbookOwner verifies parent exists.' },
  { id: 12, name: 'Cross-owner chapter tamper', operation: 'update', path: '/ebooks/userA_book/chapters/c1', expected: 'PERMISSION_DENIED', rationale: 'Parent ownerId and chapter ownerId must match caller.' },
];
