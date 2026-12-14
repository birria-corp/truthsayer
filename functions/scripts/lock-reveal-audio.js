'use strict';
// Makes reveal audio private for segments that have an answer to protect.
// Default is a DRY RUN that changes nothing. Run in Cloud Shell, from functions/:
//   npm install
//   node scripts/lock-reveal-audio.js                    dry run: list what would change
//   node scripts/lock-reveal-audio.js --apply            remove allUsers READER (reveal.* only)
//   node scripts/lock-reveal-audio.js --apply --revoke-tokens   also kill old download-token URLs
//   node scripts/lock-reveal-audio.js --restore          undo both, from the backup files
// Only objects named segments/<folder>/reveal.<ext> are touched (folder = doc id or segmentId; see main()). question.* and special.* are never touched. Segments with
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

  // Folders under segments/ are named by the Firestore doc id (uploads from the
  // app) OR by the segmentId (older migration scripts), and a segment's stored
  // reveal URL can point at either. So match by all three: folder name = doc id,
  // folder name = segmentId, object path = path in the stored reveal URL.
  const nonGated = { folders: new Set(), paths: new Set() };
  const gatedDocs = { folders: new Set(), paths: new Set() };
  const segs = await db.collection('segments').get();
  for (const d of segs.docs) {
    const x = d.data();
    const gated = Array.isArray(x.entries) && x.entries.some(e => e && e.isTrue === true);
    const t = gated ? gatedDocs : nonGated;
    t.folders.add(d.id); if (x.segmentId) t.folders.add(x.segmentId);
    const loc = x.revealAudioUrl && parseStorageUrl(x.revealAudioUrl);
    if (loc) t.paths.add(loc.path);
  }
  console.log(`segments read: ${segs.size}`);

  const [files] = await bucket.getFiles({ prefix: 'segments/' });
  const rows = [], aclChanged = readJson(ACL_BACKUP), tokenBackup = readJson(TOKEN_BACKUP);
  for (const f of files) {
    const m = f.name.match(/^segments\/([^/]+)\/reveal\.(mp3|m4a|wav)$/);
    if (!m) continue;
    const folder = m[1];
    // Left alone only when a no-answer segment (monologue) owns it.
    const ownedByNonGated = nonGated.paths.has(f.name) || (nonGated.folders.has(folder) && !gatedDocs.folders.has(folder) && !gatedDocs.paths.has(f.name));
    const kind = ownedByNonGated ? 'monologue (left alone)'
      : (gatedDocs.paths.has(f.name) || gatedDocs.folders.has(folder)) ? 'answer'
      : 'orphan (no segment points at it)';
    const protect = kind !== 'monologue (left alone)';
    const [isPublic] = await f.isPublic();
    const [meta] = await f.getMetadata();
    const tokens = (meta.metadata && meta.metadata.firebaseStorageDownloadTokens) || '';
    rows.push({ name: f.name, kind, isPublic, hasToken: !!tokens });
    if (!protect || !apply) continue;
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
  const by = k => rows.filter(r => r.kind === k);
  console.log(`\nreveal files: ${rows.length}`);
  for (const k of ['answer', 'orphan (no segment points at it)', 'monologue (left alone)']) {
    const g = by(k);
    console.log(`  ${k}: ${g.length}  (still public: ${g.filter(r => r.isPublic).length})`);
  }
  if (!apply) {
    console.log('\nWould remove public read from every file in the first two groups that is still public.');
    console.log('\nStill public, to be locked:');
    rows.filter(r => r.isPublic && !r.kind.startsWith('monologue')).forEach(r => console.log('  ' + r.kind.split(' ')[0] + '  ' + r.name));
    console.log('\nDRY RUN. Nothing changed.');
  } else {
    const left = rows.filter(r => r.isPublic && !r.kind.startsWith('monologue') && !aclChanged.includes(r.name));
    console.log(`\nDone. ACL changed on ${aclChanged.length} file(s) in total; tokens revoked on ${tokenBackup.length}. Backups: ${ACL_BACKUP}, ${TOKEN_BACKUP}. Undo: --restore`);
    console.log('Protected files still public (should be 0):', left.length);
  }
}
main().catch(e => { console.error(e.message); process.exit(1); });
