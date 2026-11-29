const STUDENT_KEY = 'voicestudy.studentId';
const VALID = /^[A-Za-z0-9_-]{8,64}$/;

/**
 * Anonymous device profile id. It scopes server-side history for this browser
 * only; it is not authentication and never contains personal information.
 */
export function getStudentId(): string {
  try {
    const stored = window.localStorage.getItem(STUDENT_KEY);
    if (stored && VALID.test(stored)) return stored;
  } catch {
    /* localStorage can be unavailable */
  }

  const generated =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `anon-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    window.localStorage.setItem(STUDENT_KEY, generated);
  } catch {
    /* ignore */
  }
  return generated;
}
