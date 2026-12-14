# Truthsayer Punch List

Started 2026-12-14 from perf audit. Status: [ ] open, [x] done. Add new functionality items at bottom.

## Performance
- [ ] P1 Shrink images: separate 192/512 icons (~15-40 KB), small header logo, WebP dashboard logo (icon.png 311 KB, logo-dashboard.jpg 71 KB)
- [ ] P2 Firestore persistent local cache; render cached first; reload only changed doc after save; skip reload when auth change keeps same admin status (`_loadSegments` lines ~2517, 3171, 3342, 3681, 3776)
- [ ] P3 Firebase SDK: modulepreload hints; lazy-import firebase-storage for admin upload only
- [ ] P4 SW: stale-while-revalidate for index.html; rethink skipWaiting/clients.claim
- [ ] P5 Search: debounce 150 ms, precompute lowercase search string per segment, content-visibility:auto on cards (`filterArchive`, `filterArchiveFull`)
- [ ] P6 (optional, conflicts with single-file standard) Lazy-load admin code as admin.js
- [ ] P7 Manifest: real 192 + maskable icon; precache sw-register.js; drop hardcoded /truthsayer/ paths in sw.js
- [ ] P8 Confirm list view doesn't create audio players per card
- [ ] P9 Delete `_layouts/Claude outputs/` (v5.3/v5.4 zips, stale index.html ~1 MB)

## New functionality
- [x] Share links (v5.5): Share on library card, opened segment, game card. Link `https://birria-corp.github.io/truthsayer/#/play/<segmentId>`.
- [~] Per-segment link previews (v5.7, built, NOT deployed): `share` Cloud Function serves OG tags ("The Truthsayer - <film>", logo og-image.jpg 1200x630, no spoilers) then redirects to #/play/<id>. Share button now emits the function URL. Deploy: DEPLOY-CLOUDSHELL.md part K. Trade-off: link is a long cloudfunctions.net URL; pretty URL would need a separate Firebase Hosting site.
- [~] Answer leak (v5.6, code done, NOT deployed): `checkAnswer` Cloud Function + sanitized `segmentsPublic` mirror, `segments` admin-only. Steps in DEPLOY.md. Open after deploy: audit non-`reveal.*` audio filenames and public object ACLs (DEPLOY step 7); optional App Check on `checkAnswer`.
- [ ] Escape Hatch integration (guide + cover note drafted for Matt (Haitch), not yet sent;, he picks option A link / B iframe / C embed+feed; v5.6 is live, v5.7 previews still undeployed). Option B/C: embed mode `#/embed/<pubId>` (chrome-free game card for iframe; check GitHub Pages can't set frame headers, so no X-Frame-Options issue, but test).
- [ ] Escape Hatch read function: `segmentsByEpisode?ep=N` + `segmentIndex` (sanitized fields only, CORS limited to escapehatchpod.com, cached). Needs deploy of v5.6 first.
- [ ] Escape Hatch: episodeNumber -> pubId JSON export for option A; decide CORS origins, App Check/rate limit on checkAnswer.
- [~] Welcome Message + Game-first landing (v5.8/v5.9, built, NOT pushed; v5.9 supersedes v5.8: admin uploads welcome audio in Settings, no rules change, no transcript): Game tab first/default, Welcome Message button (click-only, transcript, graceful when file missing), How to play, Play Random Segment, Search Segments. TODO: host records audio and uploads it in Settings. Optional later: in-browser mic recording, Remove button. Optional: nav-bar Welcome button and 15 s variant from WELCOME-GREETING.md.
- [ ] (add here)
