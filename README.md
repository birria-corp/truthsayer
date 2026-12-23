# Truthsayer

A recurring segment on the podcast [Escape Hatch](https://www.escapehatch.fm). Each week, two plausible fictions and one true fact — the audience finds the truth.

**Version:** 5.5
**Live:** https://birria-corp.github.io/truthsayer/

---

## Features

- Library of all segments with search + sort
- Game mode (landing page) — welcome message, how-to-play, Play Random Segment, Search Segments by episode/film/topic
- ▶ Play / View buttons on each library card
- Admin Segment Builder (Google sign-in required)
- Audio playback in segment modals and game view
- PWA — installable on Android/iOS/desktop
- Auto-publish when airDate passes
- Export library as JSON
- Bulk Import / Batch Edit from a dropped file or pasted JSON

---

## File Structure

```
truthsayer/
├── index.html          — PWA app (all CSS + JS inline)
├── sw.js               — Service worker: stale-while-revalidate page, cache-first images, same-origin GET only
├── sw-register.js      — Registers sw.js; `?nosw=1` kill switch (loaded by index.html)
├── firestore.rules     — Complete live Firestore rules for project zeptrack-f8720 (all apps)
├── storage.rules       — Reference copy of Storage audio rules (merge in console)
├── manifest.json       — PWA manifest
├── version.json        — { "version": "6.3" }
├── icon.png            — App icon, 512 (manifest, share fallback)
├── icon-96.png / icon-192.png            — Header / favicon / game card / apple-touch icons
├── icon-maskable-192.png / -512.png      — Android maskable icons
├── logo-dashboard.webp — Library hero image (WebP)
├── logo-dashboard.jpg  — Same image, fallback for browsers without WebP
├── README.md
├── CONTEXT.md
├── LOG.md
├── _config.yml        — Jekyll settings; `exclude` keeps docs, rules, functions and tests off the site
├── package.json        — Test tooling only (Playwright); `npm test`
├── tests/              — Browser tests with a fake Firebase; see Testing
├── .github/workflows/pages.yml — Test, then deploy to Pages
├── archive/
└── segments-in-progress/
```

---

## Segment JSON Format

```json
{
  "tsNumber": 162,
  "episodeNumber": 320,
  "airDate": "2026-09-03",
  "film": "Film Title (Year)",
  "topic": "Topic / angle",
  "variant": "standard",
  "entries": [
    { "text": "Entry one text", "isTrue": false },
    { "text": "Entry two — the true one", "isTrue": true },
    { "text": "Entry three text", "isTrue": false }
  ],
  "trueStory": "One line summary of the true answer",
  "closer": "The closing line before Here ends the Truthsayer",
  "fullText": "Complete final segment text here"
}
```

---

## Firebase

- **Project:** zeptrack-f8720 (birria corp apps)
- **Firestore collection:** segments
- **Storage bucket:** gs://zeptrack-f8720.firebasestorage.app
- **Auth:** Google sign-in, admin UID gated writes
- **Read:** Public for published + scheduled; drafts admin-only
- **Hosting:** GitHub Pages (birria-corp.github.io/truthsayer)

---

## Update Workflow

1. GitHub Desktop → **Pull origin** first
2. Copy updated files into the repo folder
3. Commit → Push origin. GitHub Actions runs the tests, then deploys (~3–4 min). A failed test stops the deploy: check the Actions tab
4. Optional before pushing: `npm install` once, then `npm test` runs the same tests locally
5. Rules changes: edit `firestore.rules`, then paste the whole file into Firebase console → Firestore → Rules → Publish. It covers ZepTrack and Production Stakeholder Board too

---

## Testing

- `tests/visitor.test.js` and `tests/admin.test.js` are gating: any failure blocks the deploy.
- `tests/known-open.test.js` checks open PUNCHLIST bugs. They report OPEN and never block. When one reports FIXED, move it into a gating suite.
- Tests never touch the real Firebase project: `tests/fakefb/` stands in for the Firebase SDK, and `tests/seed.js` builds the visitor data with the real `functions/lib.js`.
- Emergency deploy without tests: Actions → Test and deploy to Pages → Run workflow → tick skip_tests.

---

## Version History

| Version | Changes |
|---------|---------|
| v6.3 | Automatic tests and a test-gated deploy, no app changes. `npm test` runs a browser suite against a fake Firebase (visitor library, privacy of the public mirror, search and filter, game guess and reveal, share links, Event link, admin builder and edit) plus the existing server-function tests. GitHub Actions runs them on every push and deploys only when they pass; known-open punchlist bugs are reported but don't block. Pages source is now GitHub Actions. See DEPLOY-v6.3.md |
| v6.0 | Performance release, no feature changes. Smaller images (icon 512/192/96, maskable 192/512, WebP library logo with JPG fallback). Firestore persistent cache: repeat visits paint from cache, then the server read replaces it; admin saves reload only the changed doc; auth changes with the same admin status skip the reload. Firebase Storage SDK loads on first upload only; modulepreload hints for app/auth/firestore. Search debounced (150 ms) with a precomputed lowercase string per segment; `content-visibility:auto` on cards. Service worker: stale-while-revalidate for the page, no skipWaiting, no hardcoded paths, tolerant precache, kill switches (`?nosw=1`, `killSW` in version.json). In-app Update bar when version.json is newer. Manifest has separate any/maskable icons |
| v6.2 | Event page for a QR code. Link `#/event` opens an Event view (title, one audio play button, text, Go to The Game button). The Event tab (far right) is hidden unless the visitor arrived by that link this session (sessionStorage `TS_eventSession`) or is admin. Audio at Storage `segments/event/event`, uploaded in Settings → Event Page, click-only, hidden until uploaded, loaded only when the Event view opens. `EVENT_TAB_ENABLED` switch hides tab and route. See DEPLOY-v6.2.md |
| v6.1 | Functional fixes, website only. Coming Soon cards obey search and status filter; Edit now shows Closer and True story and keeps closer in fullText, and only rewrites text fields you changed (untouched segments save byte-identical, stored segmentId kept unless ep/TS/film changed); blank answer options blocked (Builder, Edit); Builder: Schedule button, Multi-Round removed (use Edit), warning on duplicate segmentId; Esc and outside-click close the segment modal (outside click ignored while editing, Esc asks first); exitPreview returns to the Library; replaced Q/special audio gets a `&v=` cache-buster; Film sort first click A-Z; update check also on tab refocus after 1 h (on-load check for everyone already existed in v6.0). Sign-in: popup on all devices (mobile redirect fallback only if popup blocked), real errors shown. Admin auto-backup: JSON export on load if last export is 4+ days old (`TS_lastExport`) |
| v5.9 | Welcome Message audio is managed in the app: admin uploads it in Settings, stored at Storage `segments/welcome/welcome` (no rules change). Button hidden from visitors until it exists; transcript removed from the page; click-only play/pause. Includes everything in v5.8 |
| v5.8 | The Game is the first tab and the landing page. Welcome Message button (click-only, plays `welcome.mp3`, transcript toggle, falls back to transcript if the file is missing; key `TS_welcomeSeen`). How to play section. Play Game renamed Play Random Segment. Search Segments box finds aired segments by episode number, TS number, film or topic. Game card gets a Search Segments button |
| v5.7 | Share links use a `share` Cloud Function for per-segment link previews (film title + logo) |
| v5.6 | Server-side answer checking via Cloud Function; public mirror collection; segments admin-only. See DEPLOY.md |
| v5.5 | Share links: Share button on library card, opened segment and in-play game card (Web Share API, copy-link fallback). Deep link `#/play/<segmentId>` opens that segment's game card; works signed out. Draft/unaired/non-playable segments have no Share |
| v5.4 | Import New and Batch Edit accept pasted JSON (array or single object, ``` fences stripped) as well as a dropped file; live validation shows segment count or the parse error before submit |
| v5.3 | Batch Edit matches by _docId → segmentId → TS # and no longer truncates segmentId on partial rows; export includes _docId and sorts by Ep #; Builder saves segmentId; edit validation (standard = exactly one correct option); variant switch keeps options; Game and modal score multi-true variants correctly; public modal shows reveal text + A audio after a guess; monologues hide the empty guess UI; scheduled segments go live by local date everywhere (Game, filters, counts); service worker now registered and limited to same-origin GET; edit mode hides view content; Game/Archive moved inside main; public reads limited to published + scheduled; authorEmail no longer written (Settings → Remove author emails); Q/A upload rows above Special; dead code removed |
| v5.2 | Edit modal no longer closes on outside click — only closes via ✕ or Cancel button |
| v5.1 | specialAudioUrl support in modal and edit UI; admin audio upload from Segment Builder |
| v5.0 | Library default sort changed to Ep # (was TS #); TS # sort removed; Release Date added as sort option |
| v4.9 | Mobile card fix — two-row layout on narrow screens (title no longer squeezed); topic hidden on mobile |
| v4.8 | Sticky tab row; Game button (replaces Play, no arrow); blue 🔊 speaker button on cards with audio; specialAudioUrl field support (modal, edit UI, upload, game card) |
| v4.7 | Library cards redesigned as single compact row — title · topic inline, Play/View/date/status all in one horizontal strip |
| v4.6 | EP/TS numbers left-justified on library cards; Exit Preview button in game view; ▶ Play + View buttons on each card (published + audio-only); Play button gates on published status + valid entries |
| v4.5 | Audio migration complete — 174 segments in Firebase Storage; questionAudioUrl + revealAudioUrl in Firestore; audio playback in segment modals and game view |
| v4.4 | Game view with audio (question + reveal); makeAudioPlayer helper; game card render uses Firestore audio URLs |
| v4.3 | Firestore data model adds questionAudioUrl, revealAudioUrl, setupText, revealText fields |
| v4.2 | Segment modal shows questionAudioUrl / revealAudioUrl audio players when present |
| v4.1 | Game tab; random segment picker; game landing → game playing state machine |
| v4.0 | Firebase project migrated to zeptrack-f8720 (Blaze plan); Storage enabled |
| v2.8 | Fixed export function referencing stale button IDs; fixed module/script scope blocking admin UI; fixed _loadSegments sort order; header version now dynamic |
| v2.7 | Admin Settings panel (gear icon in header) — Check for Updates, Export Library JSON, sign out; Export moved out of Segment Builder |
| v2.6 | Desktop sign-in uses popup; mobile uses redirect — fixes GitHub Pages Chrome auth loop |
| v2.5 | Fixed ADMIN_UIDS UID typo (O→0) blocking admin access; fixed sign-out using wrong auth check; switched sign-in from popup to redirect (COOP fix); bumped sw.js cache version |
| v2.4 | Admin-only Segment Builder tab; ADMIN_UIDS constant; Segment Builder and edit/delete/export gated to admin UID; Truthsayer logo as app icon (icon.png) |
| v2.3 | Truthsayer artwork logo replaces placeholder icon — tab favicon, PWA install, home screen, Chrome tag |
| v2.2 | Scheduled status added; Coming Soon cards for signed-out users; draft segments hidden from public; auto-publish when airDate passes; Firestore query filters drafts client-side |
| v2.1 | Export Library JSON button in Segment Builder — exports full Firestore collection as dated JSON for bulk edit workflows |
| v2.0 | Library tab replaces Dashboard + Archive. Redesigned segment cards. |
| v1.9 | Bulk Import/Batch Edit toggle in one collapsible section |
| v1.8 | Modal edit mode, Segment Builder rename, auto-increment episode number, segmentId |
| v1.7 | Dashboard logo artwork, Frank Herbert quote |
| v1.6 | Archive hides true story answers, modal shows full text first |
| v1.5 | Sort controls and dual date display on all cards |
| v1.4 | Duplicate check and auto-clear on bulk import |
| v1.3 | Drag-and-drop bulk import inside Segment Builder |
| v1.2 | 20% UI scale increase, JSON import for segment form |
| v1.1 | PWA app with Firebase segment management, dashboard, archive |
| v1.0 | Static GitHub Pages archive site |
