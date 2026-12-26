/**
 * Security rules test specification for the Dirty Dozen payloads defined in security_spec.md.
 * Run against the Firestore emulator when @firebase/rules-unit-testing is installed.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read of quotations', path: 'users/u1/quotations/q1', op: 'get', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user PII read', path: 'users/u1/quotations/q1', auth: { uid: 'u2', email_verified: true }, op: 'get', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email settings write', path: 'users/u1/profile/settings', auth: { uid: 'u1', email_verified: false }, op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Owner spoofing on quote create', path: 'users/u1/quotations/q2', auth: { uid: 'u1', email_verified: true }, payload: { ownerId: 'u2' }, expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow ghost field on create', path: 'users/u1/quotations/q3', auth: { uid: 'u1', email_verified: true }, payload: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow ghost field on update', path: 'users/u1/quotations/q1', auth: { uid: 'u1', email_verified: true }, payload: { role: 'owner' }, expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'ID poisoning symbols', path: 'users/u1/quotations/bad$id!with*symbols', auth: { uid: 'u1', email_verified: true }, op: 'create', expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Value poisoning on widthMm', path: 'users/u1/quotations/q1/items/i1', auth: { uid: 'u1', email_verified: true }, payload: { widthMm: 999999 }, expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client timestamp forgery', path: 'users/u1/quotations/q4', auth: { uid: 'u1', email_verified: true }, payload: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Immutable ownerId tampering', path: 'users/u1/quotations/q1', auth: { uid: 'u1', email_verified: true }, payload: { ownerId: 'u2' }, expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Terminal state mutation on accepted quote', path: 'users/u1/quotations/qAccepted', auth: { uid: 'u1', email_verified: true }, payload: { subtotal: 100 }, expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Orphaned item creation without parent quote', path: 'users/u1/quotations/nonexistent/items/i1', auth: { uid: 'u1', email_verified: true }, op: 'create', expect: 'PERMISSION_DENIED' },
] as const;
