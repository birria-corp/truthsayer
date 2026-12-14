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

module.exports = { AIR_TZ, pubIdFor, todayInAirTz, hasAired, buildPublic, parseStorageUrl };
