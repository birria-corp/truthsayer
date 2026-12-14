'use strict';
// READ-ONLY audit of segment audio in Storage. Changes nothing.
// Usage (from functions/, after npm install):
//   node scripts/audit-audio.js C:\path\to\serviceAccountKey.json
const admin = require('firebase-admin');
const keyPath = process.argv[2];
if (!keyPath) { console.error('Pass the service account key path'); process.exit(1); }
admin.initializeApp({
  credential: admin.credential.cert(require(require('path').resolve(keyPath))),
  storageBucket: 'zeptrack-f8720.firebasestorage.app'
});
(async () => {
  const [files] = await admin.storage().bucket().getFiles({ prefix: 'segments/' });
  const names = {}, odd = [], publicReveal = [];
  for (const f of files) {
    const parts = f.name.split('/');
    if (parts.length !== 3 || !parts[2]) continue;
    const base = parts[2].replace(/\.[^.]+$/, '');
    names[base] = (names[base] || 0) + 1;
    if (!['question', 'reveal', 'special'].includes(base)) odd.push(f.name);
    if (base === 'reveal' && (await f.isPublic())[0]) publicReveal.push(f.name);
  }
  console.log('\nFile base names (count):'); console.table(names);
  console.log('Files NOT named question/reveal/special:', odd.length); odd.slice(0, 40).forEach(n => console.log('  ' + n));
  console.log('\nreveal.* files with a public ACL (readable regardless of rules):', publicReveal.length);
  publicReveal.slice(0, 40).forEach(n => console.log('  ' + n));
})().catch(e => { console.error(e.message); process.exit(1); });
