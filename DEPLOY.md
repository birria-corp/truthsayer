# v5.6 deploy: server-side answer checking

No command-line experience? Use [DEPLOY-CLOUDSHELL.md](DEPLOY-CLOUDSHELL.md) instead; this file is the reference version.

Project `zeptrack-f8720` (shared with ZepTrack). Blaze plan required, already on.

## What changed
| Collection | Who reads | Holds |
|---|---|---|
| `segments` | admin only | Everything (isTrue, reveal text/audio, unaired content). Admin edit, Import New, Batch Edit, export, audio upload all still write here, unchanged. |
| `segmentsPublic` | anyone | Sanitized mirror, written only by Cloud Functions. Doc id = public id (sha256 of doc id), not the Firestore doc id. |
| `segmentKeys` | nobody (server) | public id → doc id lookup |

Mirror rules (`functions/lib.js`, covered by `npm test`):
- Draft: not mirrored.
- Scheduled before airDate (America/Chicago): teaser only (film, ep, TS, airDate). No text, no audio, no options.
- Aired: setup, option texts (no `isTrue`), Q audio, special audio, rounds without answers.
- Reveal text, true story, reveal audio: only in the `checkAnswer` response. Exception: segments with no correct answer (monologues) are public once aired, as before.
- Never mirrored: `fullText`, `optionsText`, `closer`, `authorUid`, `createdAt`.

Functions (`functions/index.js`):
- `syncPublicSegment`: Firestore trigger on `segments/*`. Any admin write refreshes the mirror.
- `promoteScheduled`: every 30 min, publishes scheduled segments when airDate arrives (no write happens then, so a trigger can't do it).
- `checkAnswer`: callable. `{id, choice}` → `{correct, correctIdx, revealText, trueStory, revealAudioUrl}`. Admin may check any segment (preview of drafts).
- `rebuildPublicSegments`: callable, admin only. App: Settings → Rebuild public mirror. Idempotent. Never writes `segments`.

No data is deleted or rewritten. `segments` docs are untouched, so rollback is just old app + old rules.

## Steps (order matters)
**0. Backup (2 min).** App → Settings → Export Library JSON. Keep the file.

**1. Check the Firestore location.** Firebase console → Firestore → Data/Settings shows the database location. Function triggers must be in the same region. `index.js` has `REGION = 'us-central1'` (right for `nam5` / us-central). If the database is elsewhere, change `REGION` first.

**2. Deploy functions** (from the repo folder, signed in with `firebase login`):
```
cd functions
npm install
npm test
cd ..
firebase deploy --only functions
```
`firebase.json` has no `firestore` or `storage` entry on purpose, so the CLI cannot overwrite ZepTrack's rules. First deploy asks to enable Cloud Build, Artifact Registry, Eventarc, Cloud Scheduler APIs: answer yes.

**3. Allow signed audio URLs (once).** Reveal audio is handed out as a 1-hour signed URL. The function's service account needs permission to sign for itself. Default service account for 2nd-gen functions is `<project number>-compute@developer.gserviceaccount.com`; project number is `791166858370`:
```
gcloud iam service-accounts add-iam-policy-binding 791166858370-compute@developer.gserviceaccount.com \
  --member="serviceAccount:791166858370-compute@developer.gserviceaccount.com" \
  --role="roles/iam.serviceAccountTokenCreator" --project=zeptrack-f8720
```
Skip it and the function falls back to the stored reveal URL (logs a warning). That still works while step 6 is unfinished.

**4. Push v5.6 and populate the mirror.** GitHub Desktop: Pull origin, copy files, commit `v5.6 — server-side answer checking`, push. After Pages updates (~2 min), sign in as admin on the live site and click **Settings → Rebuild public mirror**. Expect a toast like `Mirror: 166 written, 0 unchanged, 0 not public, 0 orphans removed`. Visitors see an empty library between the Pages update and the rebuild (a minute or so); do it right after the push.

Check in Firebase console → Firestore: `segmentsPublic` has one doc per published/scheduled segment. Open one: no `isTrue`, no `revealText`.

**5. Verify signed out** (private window): Library lists segments, Game works, a guess shows the reveal and plays A audio, a "Coming Soon" card has no content, a shared `#/play/<id>` link opens the game card.

**6. Lock down the old doors.** Paste both rule blocks (below) in the console. Nothing before this closes the leak; until now `segments` is still publicly readable.
- Firestore → Rules: replace the existing `match /segments/{segmentId}` block with the two blocks in `firestore.rules`. Keep ZepTrack's matches.
- Storage → Rules: replace the `match /segments/{segmentDoc}/{fileName}` block with the one in `storage.rules`.

Verify: signed out, browser console on the live site:
```js
fetch('https://firestore.googleapis.com/v1/projects/zeptrack-f8720/databases/(default)/documents/segments').then(r => r.status)  // 403
```

**7. Lock reveal audio** (Cloud Shell, after step 6 works). Audit result: names are clean, but `reveal.*` objects have an `allUsers` READER ACL, so anyone with the path can fetch them whatever the Storage rules say. This step removes that, for reveal files only, and only for segments that have an answer. `question.*` and `special.*` are untouched, and monologue segments keep public reveal audio. Nothing is deleted.

Before you start, prove the signed-URL path works: on the live site, signed out, answer a segment that has A audio and press play on the A audio. Then check Firebase console → Functions → Logs for `signAudio failed`. If you see it, redo step 3 and wait a few minutes. Do not continue until A audio plays with no warning.

In Cloud Shell (clone or upload the `functions` folder first, e.g. `git clone https://github.com/birria-corp/truthsayer && cd truthsayer/functions`):
```
npm install
node scripts/lock-reveal-audio.js
```
That is a **dry run**. It prints counts and a per-file table: which reveal files are public, which have a protected answer, and the stored URL style. Read the line `stored reveal URL style among protected`:
- `token` (firebasestorage...?token=): fine.
- `storage.googleapis`: also fine, because `checkAnswer` signs these. But these links die the moment the ACL is removed, so only continue once the A audio test above passed.

Then apply, in two stages:
```
node scripts/lock-reveal-audio.js --apply
```
Removes `allUsers` READER from protected `reveal.*` files. Re-run the A audio test signed out, and check that a raw URL such as `https://storage.googleapis.com/zeptrack-f8720.firebasestorage.app/segments/<docId>/reveal.mp3` now returns 403.

```
node scripts/lock-reveal-audio.js --apply --revoke-tokens
```
Why this stage: reveal URLs with a download token sat in the old public docs, so anyone who saved one can still play the file. The ACL change does not stop token URLs. This stage deletes the tokens on protected reveal files; `checkAnswer` then serves only signed URLs. It saves the old tokens to `reveal-token-backup.json` first. Skip it if you accept that already-leaked links keep working.

Undo both stages: `node scripts/lock-reveal-audio.js --restore` (re-adds `allUsers` READER and the saved tokens, from `reveal-acl-backup.json` and `reveal-token-backup.json` in the folder you ran it from; keep those files). Manual single-file undo: `gsutil acl ch -u AllUsers:R gs://zeptrack-f8720.firebasestorage.app/segments/<docId>/reveal.mp3`.

What each kind of link does after this:
| Link | After ACL removal | After token revoke |
|---|---|---|
| Firebase download-token URL | still works (token, not ACL) | dead for protected files |
| `storage.googleapis.com/...` URL | dead | dead |
| Signed URL from `checkAnswer` | works | works |
| Reveal audio of monologue segments | untouched | untouched |

Order versus v5.5 (live now): v5.5 plays the reveal URL straight from the public doc. Locking reveal audio before v5.6 is live and the old rules are gone would break reveal audio in v5.5 for `storage.googleapis` links, and would do nothing for token links. So step 7 comes last, after steps 2 to 6. Pasting the new Firestore rules in step 6 breaks v5.5 entirely (it can't read `segments`), so push v5.6 first, as the order already says.

## Rollback
If step 7 ran, run its `--restore` first. Re-paste the old rules from git history (or the v5.5 blocks: public read where status in published/scheduled) and redeploy v5.5. `segments` was never changed. Functions can stay deployed; they do no harm.

## Known limits
- Docs, text and audio that were public before step 6 were already exposed; this can't undo that.
- `checkAnswer` returns the answer to anyone who submits a guess, by design. A script can call it for every segment, but only for aired ones and not in one bulk read. Next hardening if wanted: Firebase App Check on `checkAnswer` (needs reCAPTCHA setup).
- Aired time uses `AIR_TZ` (America/Chicago) in `functions/lib.js`. Visitors in other zones see a scheduled segment go live at Chicago midnight, up to 30 min late. v5.5 used the visitor's local date.
- Old cached v5.5 tabs break after step 6 until reload (the service worker fetches index.html network-first, so most refresh on next open).
- Search for visitors covers film, topic and setup text only; `trueStory` / `fullText` search would reveal answers.
- Share links use the public id. v5.5 was never pushed live, so no old links exist.
- Cost: well under $1/month (one trigger per admin write, 48 small scheduled runs per day, one call per guess).
