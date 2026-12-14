'use strict';
// Makes reveal audio private for segments that have an answer to protect.
// Default is a DRY RUN that changes nothing. Run in Cloud Shell, from functions/:
//   npm install
//   node scripts/lock-reveal-audio.js                    dry run: list what would change
//   node scripts/lock-reveal-audio.js --apply            remove allUsers READER (reveal.* only)
//   node scripts/lock-reveal-audio.js --apply --revoke-tokens   also kill old download-token URLs
//   node scripts/lock-reveal-audio.js --restore          undo both, from the backup files
// Only objects named segments/<docId>/reveal.<ext> whose segment has a correct
// answer are touched. question.* and special.* are never touched. Segments with
// no answer (monologues) keep public reveal audio, because their reveal URL is
// public by design. Nothing is deleted.
const fs = require('fs');
const admin = require('firebase-admin');
const { parseStorageUrl } = require('../lib');

const BUCKET = 'zeptrack-f8720.firebasestorage.app';
const ACL_BACKUP = 'reveal-acl-backup.json';
const TOKEN_BACKUP = 'reveal-token-backup.json';
const args = new Set(process.argv.slice(2));

admin.initializeApp({ projectId: 'zeptrack-f8720', storageBucket: BUCKET }); // Cloud Shell: default credentials
const bucket = admin.storage().bucket();
const db = admin.firestore();

const readJson = p => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : []);
const style = url => {
  if (!url) return 'none';
  const l = parseStorageUrl(url);
  if (!l) return 'other';
  return /firebasestorage\.googleapis\.com/.test(url) ? (/[?&]token=/.test(url) ? 'token' : 'path') : 'storage.googleapis';
};

async function restore() {
  for (const name of readJson(ACL_BACKUP)) {
    await bucket.file(name).acl.add({ entity: 'allUsers', role: 'READER' });
    console.log('restored public read:', name);
  }
  for (const { name, tokens } of readJson(TOKEN_BACKUP)) {
    await bucket.file(name).setMetadata({ metadata: { firebaseStorageDownloadTokens: tokens } });
    console.log('restored token:', name);
  }
}

async function main() {
  if (args.has('--restore')) return restore();
  const apply = args.has('--apply'), revoke = args.has('--revoke-tokens');
  if (revoke && !apply) throw new Error('--revoke-tokens needs --apply');

  const [files] = await bucket.getFiles({ prefix: 'segments/' });
  const rows = [], aclChanged = readJson(ACL_BACKUP), tokenBackup = readJson(TOKEN_BACKUP);
  for (const f of files) {
    const m = f.name.match(/^segments\/([^/]+)\/reveal\.(mp3|m4a|wav)$/);
    if (!m) continue;
    const snap = await db.collection('segments').doc(m[1]).get();
    const src = snap.exists ? snap.data() : null;
    const gated = !!(src && Array.isArray(src.entries) && src.entries.some(e => e && e.isTrue === true));
    const [isPublic] = await f.isPublic();
    const [meta] = await f.getMetadata();
    const tokens = (meta.metadata && meta.metadata.firebaseStorageDownloadTokens) || '';
    const row = { name: f.name, gated, isPublic, urlStyle: style(src && src.revealAudioUrl), hasToken: !!tokens, doc: snap.exists };
    rows.push(row);
    if (!gated || !apply) continue;
    if (isPublic && !aclChanged.includes(f.name)) {
      await f.acl.delete({ entity: 'allUsers' });
      aclChanged.push(f.name);
      fs.writeFileSync(ACL_BACKUP, JSON.stringify(aclChanged, null, 2));
    }
    if (revoke && tokens && !tokenBackup.some(t => t.name === f.name)) {
      tokenBackup.push({ name: f.name, tokens });
      fs.writeFileSync(TOKEN_BACKUP, JSON.stringify(tokenBackup, null, 2)); // backup first
      await f.setMetadata({ metadata: { firebaseStorageDownloadTokens: null } });
    }
  }
  const g = rows.filter(r => r.gated);
  console.log(`\nreveal files: ${rows.length}  with an answer to protect: ${g.length}  monologue/other (left alone): ${rows.length - g.length}`);
  console.log('currently public among protected:', g.filter(r => r.isPublic).length);
  const styles = {}; g.forEach(r => { styles[r.urlStyle] = (styles[r.urlStyle] || 0) + 1; });
  console.log('stored reveal URL style among protected:', styles);
  const orphans = rows.filter(r => !r.doc);
  if (orphans.length) console.log('files with no segment doc (left alone):', orphans.map(r => r.name));
  if (!apply) { console.log('\nDRY RUN. Nothing changed. Per-file:'); console.table(rows); }
  else console.log(`\nDone. ACL changed on ${aclChanged.length} file(s); tokens revoked on ${tokenBackup.length}. Backups: ${ACL_BACKUP}, ${TOKEN_BACKUP}. Undo: --restore`);
}
main().catch(e => { console.error(e.message); process.exit(1); });
