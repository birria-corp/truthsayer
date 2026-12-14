'use strict';
// Pure helpers: no Firebase imports, so they can be unit-tested offline.
const crypto = require('crypto');

// Time zone used to decide when a scheduled segment has "aired".
// The app (v5.5) used the visitor's local date; the server needs one zone.
const AIR_TZ = 'America/Chicago';

// Salt only makes the public id unrelated to the Firestore doc id. It is not a
// secret. Changing it changes every public id (breaks shared links).
const PUB_SALT = 'truthsayer-pub-v1';

function pubIdFor(docId) {
  return crypto.createHash('sha256').update(PUB_SALT + ':' + docId).digest('hex').slice(0, 20);
}

// 'YYYY-MM-DD' for "now" in AIR_TZ
function todayInAirTz(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: AIR_TZ, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const get = t => parts.find(p => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function hasAired(src, today) {
  if (src.status === 'published') return true;
  if (src.status === 'scheduled') return !!src.airDate && String(src.airDate) <= today;
  return false;
}

const str = v => (typeof v === 'string' ? v : '');
const num = v => (Number.isFinite(v) ? v : null);

// Build the public mirror doc for a private segment, or null when it must not
// be public at all (draft / unknown status).
//
// Never copied: entries[].isTrue, fullText, optionsText, closer, rounds[].options[].isTrue,
// rounds[].revealText, authorUid, authorEmail, createdAt.
// Withheld until the guess is checked (when the segment has a correct answer):
// revealText, trueStory, revealAudioUrl.
// Withheld until airDate: everything except film / numbers / airDate.
function buildPublic(docId, src, today) {
  if (!src || (src.status !== 'published' && src.status !== 'scheduled')) return null;
  const pubId = pubIdFor(docId);

  if (!hasAired(src, today)) {
    return {
      pubId,
      status: 'scheduled',
      aired: false,
      film: str(src.film),
      episodeNumber: num(src.episodeNumber),
      tsNumber: num(src.tsNumber),
      airDate: src.airDate || null
    };
  }

  const entries = Array.isArray(src.entries) ? src.entries : [];
  const gated = entries.some(e => e && e.isTrue === true);
  const out = {
    pubId,
    status: 'published',
    aired: true,
    segmentId: str(src.segmentId),
    film: str(src.film),
    topic: str(src.topic),
    variant: str(src.variant) || 'standard',
    episodeNumber: num(src.episodeNumber),
    tsNumber: num(src.tsNumber),
    airDate: src.airDate || null,
    setupText: str(src.setupText),
    entries: entries.map(e => ({ text: str(e && e.text) })),
    gated,
    playable: src.playable !== false,
    questionAudioUrl: src.questionAudioUrl || null,
    specialAudioUrl: src.specialAudioUrl || null
  };
  if (Array.isArray(src.rounds) && src.rounds.length) {
    out.rounds = src.rounds.map(r => ({
      roundId: str(r && r.roundId),
      title: str(r && r.title),
      questionText: str(r && r.questionText),
      options: ((r && r.options) || []).map(o => ({ text: str(o && o.text) }))
    }));
  }
  if (!gated) {
    // Nothing to guess (monologue etc.): the reveal is public once aired.
    out.revealText = str(src.revealText);
    out.trueStory = str(src.trueStory);
    out.revealAudioUrl = src.revealAudioUrl || null;
  }
  return out;
}

// Pull the bucket + object path out of a stored audio URL. Handles
//  - https://firebasestorage.googleapis.com/v0/b/<bucket>/o/<encoded path>?alt=media&token=…
//  - https://storage.googleapis.com/<bucket>/<path>
// Returns null when the URL is not a recognised Storage URL.
function parseStorageUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'firebasestorage.googleapis.com') {
      const m = u.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
      if (m) return { bucket: m[1], path: decodeURIComponent(m[2]) };
    }
    if (u.hostname === 'storage.googleapis.com') {
      const m = u.pathname.match(/^\/([^/]+)\/(.+)$/);
      if (m) return { bucket: m[1], path: decodeURIComponent(m[2]) };
    }
  } catch (e) { /* fall through */ }
  return null;
}

const APP_URL = 'https://birria-corp.github.io/truthsayer/';
const OG_IMAGE = APP_URL + 'og-image.jpg';
const escHtml = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Link-preview page for a shared segment. `pub` is the segmentsPublic doc or
// null. Only an aired segment gets its film in the tags; drafts, unaired,
// unknown ids all get the same generic page. No answer or reveal content is
// ever used here (the mirror doesn't hold any).
function renderSharePage(pubId, pub, shareUrl) {
  const known = !!(pub && pub.aired === true && pub.film);
  const title = known ? 'The Truthsayer - ' + pub.film : 'The Truthsayer';
  const desc = 'Click to play this Escape Hatch Podcast Truthsayer segment';
  const target = known ? APP_URL + '#/play/' + encodeURIComponent(pubId) : APP_URL;
  const t = escHtml(title), d = escHtml(desc);
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>${t}</title>
<meta name="description" content="${d}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="The Truthsayer">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${escHtml(shareUrl)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${t}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="${OG_IMAGE}">
<meta http-equiv="refresh" content="0;url=${escHtml(target)}">
<script>location.replace(${JSON.stringify(target).replace(/</g, '\\u003c')});</script>
</head><body><p><a href="${escHtml(target)}">Open The Truthsayer</a></p></body></html>`;
  return { html, known, target };
}

module.exports = { renderSharePage, APP_URL, OG_IMAGE, AIR_TZ, pubIdFor, todayInAirTz, hasAired, buildPublic, parseStorageUrl };
