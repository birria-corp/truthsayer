'use strict';
const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const logger = require('firebase-functions/logger');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const { AIR_TZ, pubIdFor, todayInAirTz, hasAired, buildPublic, parseStorageUrl, renderSharePage } = require('./lib');

initializeApp();
const db = getFirestore();

// Same UID as firestore.rules / the app's ADMIN_UIDS.
const ADMIN_UIDS = ['ZbRaWy2Ld5MPG0AtzyElphKWUiZ2'];
// Firestore is in the default location of project zeptrack-f8720. If the
// database is not in us-central1/nam5, set this to a region close to it.
const REGION = 'us-central1';

const SEGMENTS = 'segments';            // private master (admin read/write only)
const PUBLIC = 'segmentsPublic';        // sanitized mirror, world-readable
const KEYS = 'segmentKeys';             // pubId -> docId lookup, server only

const isAdmin = req => !!(req.auth && ADMIN_UIDS.includes(req.auth.uid));

// ── Mirror writer ─────────────────────────────────────────────────────────
async function syncOne(docId, src, today) {
  const pubId = pubIdFor(docId);
  const pubRef = db.collection(PUBLIC).doc(pubId);
  const keyRef = db.collection(KEYS).doc(pubId);
  const built = src ? buildPublic(docId, src, today) : null;
  if (!built) {
    await Promise.all([pubRef.delete(), keyRef.delete()]);
    return 'deleted';
  }
  // Skip the write when nothing changed (keeps the 30-minute job cheap).
  const cur = await pubRef.get();
  if (cur.exists) {
    const { updatedAt, ...rest } = cur.data();
    if (JSON.stringify(sortKeys(rest)) === JSON.stringify(sortKeys(built))) return 'unchanged';
  }
  await Promise.all([
    pubRef.set({ ...built, updatedAt: new Date() }),
    keyRef.set({ docId })
  ]);
  return 'written';
}

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    return Object.keys(v).sort().reduce((o, k) => { o[k] = sortKeys(v[k]); return o; }, {});
  }
  return v;
}

// Any admin write (edit, import, batch edit, delete) refreshes the mirror.
exports.syncPublicSegment = onDocumentWritten({ document: `${SEGMENTS}/{docId}`, region: REGION }, async event => {
  const after = event.data.after;
  const result = await syncOne(event.params.docId, after.exists ? after.data() : null, todayInAirTz());
  logger.info('syncPublicSegment', { docId: event.params.docId, result });
});

// Scheduled segments go live by date, with no write to trigger a sync.
exports.promoteScheduled = onSchedule({ schedule: 'every 30 minutes', timeZone: AIR_TZ, region: REGION }, async () => {
  const today = todayInAirTz();
  const snap = await db.collection(SEGMENTS).where('status', '==', 'scheduled').get();
  let written = 0;
  for (const d of snap.docs) {
    if (hasAired(d.data(), today)) {
      if ((await syncOne(d.id, d.data(), today)) === 'written') written++;
    }
  }
  logger.info('promoteScheduled', { scheduled: snap.size, promoted: written, today });
});

// Admin-only: rebuild the whole mirror from `segments`. Idempotent. Use for the
// first migration and whenever the mirror might be out of sync. Never touches
// `segments`. Also removes mirror docs whose source is gone.
exports.rebuildPublicSegments = onCall({ region: REGION, timeoutSeconds: 300, memory: '512MiB', cors: true, invoker: 'public' }, async req => {
  if (!isAdmin(req)) throw new HttpsError('permission-denied', 'Admin only');
  const today = todayInAirTz();
  const counts = { written: 0, unchanged: 0, deleted: 0, orphansRemoved: 0 };
  const live = new Set();
  const snap = await db.collection(SEGMENTS).get();
  for (const d of snap.docs) {
    live.add(pubIdFor(d.id));
    counts[await syncOne(d.id, d.data(), today)]++;
  }
  const mirrors = await db.collection(PUBLIC).select().get();
  for (const m of mirrors.docs) {
    if (!live.has(m.id)) {
      await Promise.all([m.ref.delete(), db.collection(KEYS).doc(m.id).delete()]);
      counts.orphansRemoved++;
    }
  }
  logger.info('rebuildPublicSegments', counts);
  return { sources: snap.size, ...counts };
});

// ── Answer check ──────────────────────────────────────────────────────────
// Input:  { id, choice }  id = public id (admin may also pass the doc id)
// Output: { correct, correctIdx[], revealText, trueStory, revealAudioUrl }
exports.checkAnswer = onCall({ region: REGION, maxInstances: 10, cors: true, invoker: 'public' }, async req => {
  const { id, choice } = req.data || {};
  if (typeof id !== 'string' || !id || id.length > 128 || id.includes('/')) {
    throw new HttpsError('invalid-argument', 'Bad segment id');
  }
  if (!Number.isInteger(choice) || choice < 0 || choice > 50) {
    throw new HttpsError('invalid-argument', 'Bad choice');
  }
  const admin = isAdmin(req);

  let snap = null;
  if (admin) {
    const direct = await db.collection(SEGMENTS).doc(id).get();
    if (direct.exists) snap = direct;
  }
  if (!snap) {
    const key = await db.collection(KEYS).doc(id).get();
    if (!key.exists) throw new HttpsError('not-found', 'Segment not available');
    snap = await db.collection(SEGMENTS).doc(key.data().docId).get();
  }
  if (!snap.exists) throw new HttpsError('not-found', 'Segment not available');

  const src = snap.data();
  if (!admin && !hasAired(src, todayInAirTz())) {
    throw new HttpsError('not-found', 'Segment not available'); // same answer as unknown id
  }
  const entries = Array.isArray(src.entries) ? src.entries : [];
  const correctIdx = entries.map((e, i) => (e && e.isTrue === true ? i : -1)).filter(i => i >= 0);
  if (!correctIdx.length) throw new HttpsError('failed-precondition', 'Segment has no answer to check');
  if (choice >= entries.length) throw new HttpsError('invalid-argument', 'Bad choice');

  return {
    correct: correctIdx.includes(choice),
    correctIdx,
    revealText: typeof src.revealText === 'string' ? src.revealText : '',
    trueStory: typeof src.trueStory === 'string' ? src.trueStory : '',
    revealAudioUrl: await signAudio(src.revealAudioUrl)
  };
});

// Short-lived signed URL, so reveal audio can sit behind Storage rules that
// block public reads of reveal.* files. Falls back to the stored URL (which
// carries a download token) if signing is not permitted — see DEPLOY.md.
async function signAudio(url) {
  if (!url) return null;
  const loc = parseStorageUrl(url);
  if (!loc) return url;
  try {
    const [signed] = await getStorage().bucket(loc.bucket).file(loc.path).getSignedUrl({
      version: 'v4', action: 'read', expires: Date.now() + 60 * 60 * 1000
    });
    return signed;
  } catch (e) {
    logger.warn('signAudio failed, returning stored URL', { message: e.message });
    return url;
  }
}

// ── Link previews ─────────────────────────────────────────────────────────
// GET /share/<publicId>  → small HTML page with Open Graph tags (title with the
// film, logo image), then sends people on to the app's #/play/<id> link.
// Chat apps read the tags and never run the redirect; they ignore #fragments,
// which is why the app's own link can't carry a per-segment preview.
exports.share = onRequest({ region: REGION, maxInstances: 5, cors: false, invoker: 'public' }, async (req, res) => {
  const m = String(req.path || '').match(/^\/(?:share\/)?([0-9a-f]{20})\/?$/);
  const pubId = m ? m[1] : (/^[0-9a-f]{20}$/.test(String(req.query.id || '')) ? String(req.query.id) : null);
  let pub = null;
  if (pubId) {
    try {
      const snap = await db.collection(PUBLIC).doc(pubId).get();
      pub = snap.exists ? snap.data() : null;
    } catch (e) { logger.warn('share lookup failed', { message: e.message }); }
  }
  const shareUrl = `https://${REGION}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/share/${pubId || ''}`;
  const { html } = renderSharePage(pubId, pub, shareUrl);
  res.set('Content-Type', 'text/html; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=300, s-maxage=300');
  res.status(200).send(html);
});
