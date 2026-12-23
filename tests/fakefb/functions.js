// Fake firebase-functions module. checkAnswer answers from localStorage FAKE_ANSWERS
// ({ "<publicId>": { correctIdx, revealText, trueStory, revealAudioUrl } }), which the
// test seeds from the private segments the same way functions/index.js does.
export function getFunctions() { return {}; }
export function httpsCallable(fns, name) {
  return async data => {
    if (name !== 'checkAnswer') throw new Error('unknown function ' + name);
    const a = JSON.parse(localStorage.getItem('FAKE_ANSWERS') || '{}')[data.id];
    if (!a) throw Object.assign(new Error('Segment not found'), { code: 'not-found' });
    return { data: { correct: a.correctIdx.includes(data.choice), correctIdx: a.correctIdx,
      revealText: a.revealText, trueStory: a.trueStory, revealAudioUrl: a.revealAudioUrl || null } };
  };
}
