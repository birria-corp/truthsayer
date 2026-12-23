// Fake firebase-auth module. The signed-in user comes from localStorage FAKE_USER:
// 'admin' (the Truthsayer admin uid), 'visitor' (any other account) or unset (signed out).
const ADMIN_UID = 'ZbRaWy2Ld5MPG0AtzyElphKWUiZ2';
function current() {
  const who = localStorage.getItem('FAKE_USER');
  if (who === 'admin') return { uid: ADMIN_UID, email: 'admin@example.com' };
  if (who === 'visitor') return { uid: 'visitor-1', email: 'visitor@example.com' };
  return null;
}
export function getAuth() { return {}; }
export class GoogleAuthProvider {}
export async function signInWithPopup() { localStorage.setItem('FAKE_USER', 'visitor'); location.reload(); }
export async function signInWithRedirect() {}
export async function getRedirectResult() { return null; }
export async function signOut() { localStorage.removeItem('FAKE_USER'); location.reload(); }
export function onAuthStateChanged(auth, cb) { setTimeout(() => cb(current()), 30); return () => {}; }
