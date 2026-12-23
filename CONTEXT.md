# Claude Session Context — The Truthsayer

## Who I Am
- **Name:** Doctor (Spencer Thompson) — goes by "Birria" in some contexts
- **GitHub account:** `birria-corp`
- **Claude goes by:** Fez

---

## This Project

- **Name:** The Truthsayer
- **Type:** PWA App + Weekly Podcast Segment Production
- **Goal:** Manage and produce the Truthsayer segment for the Escape Hatch podcast
- **Status:** Active
- **Repo:** https://github.com/birria-corp/truthsayer
- **Live URL:** https://birria-corp.github.io/truthsayer/
- **Current version:** v6.3
- **Stack:** Single-file HTML, vanilla JS, Firebase Firestore + Storage + Auth, GitHub Pages

---

## Current State

### Library
- **166 segments** in Firestore (eps 137–321, with gaps)
- Firestore doc IDs are **auto-generated** — segmentId is a field on the doc, not the doc ID
- Library default sort: **Ep # descending**
- Sort options: Ep #, Film, Release Date
- TS # is retired as a sort field (non-standard segments don't have one)

### Audio
- **questionAudioUrl** / **revealAudioUrl** — standard Q/A segments (hosted in Firebase Storage)
- **specialAudioUrl** — non-standard / monologue segments
- CORS configured on Storage bucket via `set-cors.js` — browser uploads from GitHub Pages work
- ~40 new Q/A pairs migrated (eps 231–321) via `migrate-qa-new.js`
- Special audio migrated for ep-165, ep-227, ep-244, ep-289 via `migrate-special-v2.js`
- ep-250 renamed: old doc `ep-250-the-empire-strikes-back` deleted; new doc created with correct ID; specialAudioUrl preserved (Storage file path unchanged)

### Auth / Admin
- Google sign-in via Firebase Auth
- Admin UID: `ZbRaWy2Ld5MPG0AtzyElphKWUiZ2`
- Storage rules: `allow write: if request.auth.uid == 'ZbRaWy2Ld5MPG0AtzyElphKWUiZ2'`
- Firestore rules: `allow write: if request.auth.uid == 'ZbRaWy2Ld5MPG0AtzyElphKWUiZ2'`
- Admin can upload audio directly from Segment Builder

### Firebase
- **Project:** zeptrack-f8720 (birria corp apps, Blaze plan)
- **Firestore collection:** segments
- **Storage bucket:** gs://zeptrack-f8720.firebasestorage.app
- **Auth:** Google sign-in

### Visibility Model
- `published` — full card, clickable, visible to all
- `scheduled` — Coming Soon card for signed-out users; full card for admin; auto-promotes when airDate passes
- `draft` — hidden from public; visible to admin only

### Game Mode
- Random playable segment (audio not required); avoids repeating the previous segment
- `isGamePlayable(s)`: effectively published (published, or scheduled with airDate ≤ local today) && `playable !== false` && ≥2 entries && at least one `isTrue`
- Scoring uses the picked entry's `isTrue`; every true entry is highlighted (handles all-true / list variants)

---

## Active Features

- **Library tab** — search, filter by status, sort (Ep #, Film, Release Date)
- **Segment cards** — compact single-row; speaker 🔊 icon when audio present; Play + View buttons
- **Two-row mobile layout** — flex-wrap at 600px; title preserved, topic hidden
- **Sticky tab row**
- **Modal** — full segment detail; audio players for Q/A and special audio; Edit mode for admin
- **Public modal** — guess first; reveal text + A audio unlock after submit; monologues (no entries) show setup + reveal with no guess UI
- **Edit modal** — closes only via ✕ button or Cancel; outside clicks do NOT close (v5.2); view content hidden while editing (v5.3)
- **Edit audio rows** — Q Audio, A Audio, then Special Audio; upload/replace/remove per row
- **Segment Builder** (admin only) — new segment form, live segmentId preview, saves segmentId. Audio upload lives in the Edit modal, not the Builder
- **Settings → Remove author emails** — one-time cleanup that deletes `authorEmail` from every doc
- **Game tab (first tab, default landing)** — Welcome Message button (audio uploaded by admin in Settings to Storage `segments/welcome/welcome`; hidden for visitors until it exists; click-only; `TS_welcomeSeen`; no transcript on page, script lives in WELCOME-GREETING.md), How to play, Play Random Segment, Search Segments (playable aired segments only: episode, TS #, film, topic; Enter plays top hit). Random playable segment; Q/A audio playback; reveal on answer
- **Export Library JSON** — exports full collection sorted by Ep # as dated JSON; each row carries `_docId`
- **Auto-update checker** — compares APP_VERSION against version.json on mount

---

## Key Technical Decisions

### Version Bumping (all 3 simultaneously)
- `APP_VERSION` constant in index.html
- `version.json`
- `CACHE_VERSION` in sw.js

### Performance design (v6.0)
- Firestore `initializeFirestore` with persistent multi-tab cache. `_loadSegments`: cache paint (`getDocsFromCache`) then server `getDocs`; the other mode's data is dropped on admin/visitor switch. `_reloadSegment(id)` re-reads one doc (admin save/create), `_removeSegmentLocal(id)` after delete, `_loadSegments(true)` after bulk jobs. Visitors only ever read `segmentsPublic`.
- Storage SDK lazy: `window._loadStorage()` returns `{storage, ref, uploadBytes, getDownloadURL}`.
- SW: page = stale-while-revalidate (revalidates with `cache:'no-cache'`, cached copy older than 3 days is not served first); `version.json` and `sw.js` never intercepted; no skipWaiting. Update path = Update bar -> `hardRefresh()` (unregister, clear caches, reload).
- Known trade-off: an admin's browser keeps the master `segments` docs in IndexedDB after sign-out (code never reads them in visitor mode).

### segmentId format (field, not doc ID)
- `ep-{episodeNumber}-{film-slug}` — primary format
- Falls back to `ts-{tsNumber}-{film-slug}` for older segments
- Firestore doc IDs are auto-generated; always query by segmentId field, not doc ID

### Sort Default
- Library: `episodeNumber` descending
- Archive (admin): `episodeNumber` descending
- Initial load: sorted by `episodeNumber` ascending

### Firestore Rules (v5.3)
- Read: admin, or `resource.data.status in ['published','scheduled']`
- Write: admin UID only
- Public client query uses `where('status','in',['published','scheduled'])` to match — rules are not filters
- **Shared project:** zeptrack-f8720 also hosts ZepTrack. `firestore.rules` is the complete live ruleset for every app (paste whole); `storage.rules` covers Truthsayer only, so merge its block in the console

### Bulk Import / Batch Edit (v5.3)
- **Import New** — adds docs; skips rows whose segmentId or tsNumber already exists; fills segmentId, defaults status to draft
- **Batch Edit** — matches `_docId` → `segmentId` → `tsNumber`; merges only fields present in the row; rebuilds segmentId only when the row changes film/episodeNumber/tsNumber without supplying segmentId; duplicate keys are reported as AMBIGUOUS
- New segments always go through Import New
- Input: drop/browse a .json file, or paste JSON into the textarea (array or single object; ``` fences stripped). Parses live; button enables only on valid JSON. Paste text survives an Import/Edit mode switch

### Storage CORS
- Set via `node set-cors.js --key ./serviceAccountKey.json` from `Desktop\FirebaseLoad\`
- Allows PUT/POST from `https://birria-corp.github.io`

### Modal Close Behavior (v5.2, revised v6.1)
- v5.2 removed `onclick` on the overlay so an edit is never lost by a stray click.
- v6.1: Esc and a click on the dark overlay close the segment modal in view mode. In edit mode outside click is ignored and Esc asks "Discard your changes?" (then returns to view mode). Esc also closes the Settings panel first if open.

### Edit data rules (v6.1)
- Edit form has Closer and True story fields. `saveEdit` snapshots the segment on open (`_editBase`) and only writes setupText/revealText/closer/trueStory/optionsText/fullText/entries when they changed. fullText = setup + options + reveal + closer (closer skipped if reveal already contains it).
- Stored `segmentId` kept unless episode/TS number or film changed.
- Blank option text blocked (`validateEntries`, plus multi-round rounds).
- Builder: Multi-Round not offered (no rounds editor); Schedule needs a future Release Date; duplicate segmentId asks confirm.
- Audio uploads append `&v=<ms>` (`bustUrl`) to the stored URL. Reveal audio is re-signed per guess by `checkAnswer`, so it never goes stale.

### Sign-in (v6.1)
- Popup on all devices; redirect only if popup blocked/unsupported. Cause of the mobile failure: redirect sign-in from github.io via firebaseapp.com loses its result under third-party storage partitioning (Safari ITP, Chrome). Errors are shown in a toast with the Firebase error code.
- Durable fix if popup still fails on a phone: serve the app from Firebase Hosting (same-origin authDomain), see DEPLOY-v6.1.md.

### Auto backup (v6.1)
- Admin only, 8 s after sign-in on load: if `TS_lastExport` is missing or 4+ days old, `exportLibrary(true)` downloads the JSON and stamps it (manual export stamps too).

---

## Segment Data Model

```json
{
  "segmentId": "ep-321-the-fly-1986",
  "tsNumber": 163,
  "episodeNumber": 321,
  "airDate": "2026-09-XX",
  "film": "The Fly (1986)",
  "topic": "...",
  "variant": "standard",
  "entries": [{"text": "...", "isTrue": false}],
  "trueStory": "...",
  "setupText": "...",
  "revealText": "...",
  "closer": "...",
  "fullText": "...",
  "questionAudioUrl": "https://storage.googleapis.com/...",
  "revealAudioUrl": "https://storage.googleapis.com/...",
  "specialAudioUrl": null,
  "status": "published",
  "playable": true,
  "authorUid": "...",
  "createdAt": "...",
  "updatedAt": "..."
}
```

Note: `recordDate` is deprecated — use `airDate` only.

---

## Firebase Scripts (Desktop\FirebaseLoad\)

| Script | Purpose |
|--------|---------|
| `set-cors.js` | Set CORS on Storage bucket |
| `batch-update-firestore.js` | Bulk update metadata from JSON export (preserves audio URLs) |
| `migrate-special-v2.js` | Migrate special audio for specific eps |
| `migrate-qa-new.js` | Migrate Q/A audio pairs from Drive |
| `cleanup-old-docs.js` | Remove pre-batch duplicate Firestore docs |
| `fix-ep231.js` | One-off fix for Constantine entries + revealText |
| `lookup-ep231.js` | Diagnostic: find doc by episodeNumber |
| `fix-remaining-audio.js` | Upload Q/A audio for ep-294 (Point Blank) and ep-223 (Star Trek TMP); idempotent |

**Critical:** `batch-update-firestore.js` uses segmentId as the Firestore doc ID key — this creates new docs if a segment's existing doc has an auto-generated ID. Always run `cleanup-old-docs.js` after a batch update to remove the old duplicates.

---

## Open Items

- Paste the v5.3 `segments` read rule into Firebase console (after deploying v5.3 — the old open rule still accepts the new query)
- Run Settings → Remove author emails once
- Confirm in DevTools → Application that sw.js registers on the live site
- v6.1 deploy: follow DEPLOY-v6.1.md (website only). v6.0 deploy: DEPLOY-v6.0.md; after pushing, reload twice (stale-while-revalidate shows the old page once)
- Service worker kill switches: open `.../truthsayer/?nosw=1` on a device stuck on a bad version; or put `"killSW": true` in version.json for one deploy

---

## Version History

| Version | Changes |
|---------|---------|
| v6.0 | Performance release, no feature changes. Smaller images (icon 512/192/96, maskable 192/512, WebP library logo with JPG fallback). Firestore persistent cache: repeat visits paint from cache, then the server read replaces it; admin saves reload only the changed doc; auth changes with the same admin status skip the reload. Firebase Storage SDK loads on first upload only; modulepreload hints for app/auth/firestore. Search debounced (150 ms) with a precomputed lowercase string per segment; `content-visibility:auto` on cards. Service worker: stale-while-revalidate for the page, no skipWaiting, no hardcoded paths, tolerant precache, kill switches (`?nosw=1`, `killSW` in version.json). In-app Update bar when version.json is newer. Manifest has separate any/maskable icons |
| v6.3 | Automatic tests and test-gated deploy (no app changes). `npm test` = browser suite on a fake Firebase (`tests/`) + functions lib tests. `.github/workflows/pages.yml`: test job, then Jekyll build and Pages deploy only on pass. Known-open PUNCHLIST bugs (#14, #15, #19, #20) are reported, not gating. Pages source must be GitHub Actions |
| v6.2 | Event page for a QR code. Link `#/event` opens an Event view (title, one audio play button, text, Go to The Game button). The Event tab (far right) is hidden unless the visitor arrived by that link this session (sessionStorage `TS_eventSession`) or is admin. Audio at Storage `segments/event/event`, uploaded in Settings → Event Page, click-only, hidden until uploaded, loaded only when the Event view opens. `EVENT_TAB_ENABLED` switch hides tab and route. See DEPLOY-v6.2.md |
| v6.1 | Functional fixes, website only. Coming Soon cards obey search and status filter; Edit now shows Closer and True story and keeps closer in fullText, and only rewrites text fields you changed (untouched segments save byte-identical, stored segmentId kept unless ep/TS/film changed); blank answer options blocked (Builder, Edit); Builder: Schedule button, Multi-Round removed (use Edit), warning on duplicate segmentId; Esc and outside-click close the segment modal (outside click ignored while editing, Esc asks first); exitPreview returns to the Library; replaced Q/special audio gets a `&v=` cache-buster; Film sort first click A-Z; update check also on tab refocus after 1 h (on-load check for everyone already existed in v6.0). Sign-in: popup on all devices (mobile redirect fallback only if popup blocked), real errors shown. Admin auto-backup: JSON export on load if last export is 4+ days old (`TS_lastExport`) |
| v5.9 | Welcome Message audio is managed in the app: admin uploads it in Settings, stored at Storage `segments/welcome/welcome` (no rules change). Button hidden from visitors until it exists; transcript removed from the page; click-only play/pause. Includes everything in v5.8 |
| v5.8 | The Game is the first tab and the landing page. Welcome Message button (click-only, plays `welcome.mp3`, transcript toggle, falls back to transcript if the file is missing; key `TS_welcomeSeen`). How to play section. Play Game renamed Play Random Segment. Search Segments box finds aired segments by episode number, TS number, film or topic. Game card gets a Search Segments button |
| v5.7 | Share links go through the `share` Cloud Function so previews show "The Truthsayer - <film>" and the logo (og-image.jpg); drafts/unaired get generic tags |
| v5.6 | Server-side answer checking: `checkAnswer` Cloud Function; visitors read sanitized `segmentsPublic` mirror (no isTrue/reveal/unaired content); `segments` admin-only; Settings → Rebuild public mirror; share links use hashed public id. Deploy per DEPLOY.md |
| v5.5 | Share links: Share button on library card, opened segment and in-play game card (Web Share API, copy-link fallback). Deep link `#/play/<segmentId>` opens that segment's game card; works signed out. Draft/unaired/non-playable segments have no Share |
| v5.4 | Import New and Batch Edit accept pasted JSON (array or single object, ``` fences stripped) as well as a dropped file; live validation shows segment count or the parse error before submit |
| v5.3 | Batch Edit matches by _docId → segmentId → TS # and no longer truncates segmentId on partial rows; export includes _docId and sorts by Ep #; Builder saves segmentId; edit validation (standard = exactly one correct option); variant switch keeps options; Game and modal score multi-true variants correctly; public modal shows reveal text + A audio after a guess; monologues hide the empty guess UI; scheduled segments go live by local date everywhere (Game, filters, counts); service worker now registered and limited to same-origin GET; edit mode hides view content; Game/Archive moved inside main; public reads limited to published + scheduled; authorEmail no longer written (Settings → Remove author emails); Q/A upload rows above Special; dead code removed |
| v5.2 | Edit modal no longer closes on outside click — only closes via ✕ or Cancel button |
| v5.1 | specialAudioUrl support in modal and edit UI; admin audio upload from Segment Builder |
| v5.0 | Library default sort changed to Ep # (was TS #); TS # sort removed; Release Date added as sort option |
| v4.9 | Mobile card two-row layout fix; topic hidden on mobile; CORS enabled for Storage browser uploads |
| v4.8 | Sticky tab row; Game button; blue 🔊 speaker on audio cards; specialAudioUrl field support |
| v4.7 | Library cards redesigned as compact single row |
| v4.6 | EP/TS numbers left-justified; Exit Preview; Play + View buttons on cards |
| v4.5 | Audio migration complete — 174 segments in Storage; questionAudioUrl + revealAudioUrl in Firestore |
| v4.4 | Game view with audio; makeAudioPlayer helper |
| v4.3 | Firestore model adds questionAudioUrl, revealAudioUrl, setupText, revealText |
| v4.2 | Segment modal shows audio players |
| v4.1 | Game tab; random segment picker |
| v4.0 | Firebase migrated to zeptrack-f8720 (Blaze plan); Storage enabled |
| v2.8–2.5 | Various auth, export, and admin fixes |
| v2.4 | Admin-only Segment Builder; ADMIN_UIDS |
| v2.0 | Library tab replaces Dashboard + Archive |
| v1.0 | Static GitHub Pages archive |

---

## Deployment Workflow

1. GitHub Desktop → Pull origin
2. Copy updated files into repo folder
3. Commit with message: `v5.5 — [description]`
4. Push origin → GitHub Pages auto-deploys (~2 min)
