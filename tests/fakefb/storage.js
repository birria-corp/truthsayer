// Fake firebase-storage module. Uploads are recorded, never sent.
window.__uploads = [];
export function getStorage() { return {}; }
export function ref(storage, path) { return { fullPath: path }; }
export async function uploadBytes(r, file) { window.__uploads.push(r.fullPath); return { ref: r }; }
export async function getDownloadURL(r) { return 'https://fake.storage/' + encodeURIComponent(r.fullPath) + '?token=t' + window.__uploads.length; }
