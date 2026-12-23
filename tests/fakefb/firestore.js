// Fake firebase-firestore module. Documents live in localStorage FAKE_FS as
// { "<collection>/<docId>": data }. Rules are mirrored: `segments` is admin-only.
const ADMIN_UID = 'ZbRaWy2Ld5MPG0AtzyElphKWUiZ2';
const load = () => JSON.parse(localStorage.getItem('FAKE_FS') || '{}');
const save = s => localStorage.setItem('FAKE_FS', JSON.stringify(s));
const clone = v => JSON.parse(JSON.stringify(v));
const SERVER_TS = { __ts: true };
const DELETE = { __delete: true };
function guard(path) {
  if (path.startsWith('segments/') || path === 'segments') {
    if (localStorage.getItem('FAKE_USER') !== 'admin') throw Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
  }
}
function prep(data) {
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) throw new Error('undefined field ' + k);
    if (v === SERVER_TS) out[k] = new Date().toISOString();
    else out[k] = v;
  }
  return out;
}
window.__fsWrites = [];
export function getFirestore() { return {}; }
export function initializeFirestore() { return {}; }
export function persistentLocalCache() { return {}; }
export function persistentMultipleTabManager() { return {}; }
export function collection(db, ...p) { return { path: p.join('/') }; }
export function doc(db, ...p) { return { path: p.join('/'), id: p[p.length - 1] }; }
export function query(c) { return c; }
export function where() { return {}; }
export function orderBy() { return {}; }
export function serverTimestamp() { return SERVER_TS; }
export function deleteField() { return DELETE; }
export async function getDocsFromCache() { throw new Error('no cache in tests'); }
export async function getDocs(col) {
  guard(col.path);
  const s = load(); const pre = col.path + '/';
  const docs = Object.keys(s).filter(k => k.startsWith(pre) && !k.slice(pre.length).includes('/'))
    .map(k => ({ id: k.slice(pre.length), data: () => clone(s[k]) }));
  return { empty: !docs.length, size: docs.length, docs, forEach: f => docs.forEach(f) };
}
export async function getDoc(ref) {
  guard(ref.path);
  const d = load()[ref.path];
  return { id: ref.id, exists: () => !!d, data: () => d && clone(d), metadata: { fromCache: false } };
}
export async function setDoc(ref, data, opts) {
  guard(ref.path);
  const s = load(); const d = prep(data);
  const base = opts && opts.merge && s[ref.path] ? s[ref.path] : {};
  for (const [k, v] of Object.entries(d)) { if (v === DELETE) delete base[k]; else base[k] = clone(v); }
  s[ref.path] = base; save(s); window.__fsWrites.push(ref.path);
}
export async function addDoc(col, data) {
  guard(col.path);
  const id = 'auto' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const s = load(); s[col.path + '/' + id] = clone(prep(data)); save(s); window.__fsWrites.push(col.path + '/' + id);
  return { id, path: col.path + '/' + id };
}
export async function deleteDoc(ref) { guard(ref.path); const s = load(); delete s[ref.path]; save(s); }
