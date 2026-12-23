// Test library. Private segments go in `segments` (admin view). The public mirror
// and answer table are built with the real functions/lib.js so the visitor view
// sees exactly what the server would publish.
const { buildPublic, pubIdFor } = require('../functions/lib');

const TODAY = '2026-06-15'; // fixed "today" for the mirror; client clock is pinned in the harness
const segs = {
  pub1: { segmentId: 'ep-300-the-shining', episodeNumber: 300, tsNumber: 140, film: 'The Shining (1980)', topic: "Stephen King's band",
    variant: 'standard', status: 'published', airDate: '2026-03-17', setupText: 'Which band did Stephen King play in?',
    entries: [{ text: 'The Rock Bottom Remainders', isTrue: true }, { text: 'The Overlook Trio', isTrue: false }, { text: 'Carrie Underwood Tribute', isTrue: false }],
    revealText: 'He played rhythm guitar in The Rock Bottom Remainders.', trueStory: 'Rock Bottom Remainders', closer: 'CLOSER-KEEP', fullText: 'FULL-SECRET', playable: true },
  pub2: { segmentId: 'ep-301-project-hail-mary', episodeNumber: 301, tsNumber: 141, film: 'Project Hail Mary (2026)', topic: 'Ryan Gosling early career',
    variant: 'standard', status: 'published', airDate: '2026-03-26', setupText: 'Which Gosling fact is true?',
    entries: [{ text: 'Born in the 1980s and nominated first', isTrue: true }, { text: 'Was a Mouseketeer at 30', isTrue: false }],
    revealText: '', trueStory: 'First Best Actor nominee born in the 1980s.', fullText: 'FULL-SECRET', playable: true },
  sched: { segmentId: 'ep-400-future-film', episodeNumber: 400, tsNumber: 200, film: 'Future Film (2027)', topic: 'Unaired topic',
    variant: 'standard', status: 'scheduled', airDate: '2026-12-31', setupText: 'UNAIRED-SECRET',
    entries: [{ text: 'a', isTrue: true }, { text: 'b', isTrue: false }], revealText: 'UNAIRED-REVEAL', playable: true },
  draft: { segmentId: 'ep-401-draft-film', episodeNumber: 401, film: 'Draft Film', topic: 'Draft topic', variant: 'standard', status: 'draft',
    entries: [{ text: 'x', isTrue: true }, { text: 'y', isTrue: false }], revealText: 'DRAFT-REVEAL' }
};

function build() {
  const fs = {}, answers = {}, pub = {};
  for (const [id, s] of Object.entries(segs)) {
    fs['segments/' + id] = s;
    const p = buildPublic(id, s, TODAY);
    if (!p) continue;
    fs['segmentsPublic/' + p.pubId] = p;
    pub[id] = p.pubId;
    const correctIdx = (s.entries || []).map((e, i) => (e.isTrue ? i : -1)).filter(i => i >= 0);
    if (correctIdx.length) answers[p.pubId] = { correctIdx, revealText: s.revealText || '', trueStory: s.trueStory || '', revealAudioUrl: null };
  }
  return { fs, answers, pub };
}

module.exports = { segs, build, TODAY, pubIdFor };
