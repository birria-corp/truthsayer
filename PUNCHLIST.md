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
- [ ] Per-segment social preview tags (og:title/og:image): hash links share one static preview since crawlers ignore the fragment. Needs per-segment static pages (e.g. generated `/s/<id>/index.html` redirecting to `#/play/<id>`) or a Cloud Function.
- [~] Answer leak (v5.6, code done, NOT deployed): `checkAnswer` Cloud Function + sanitized `segmentsPublic` mirror, `segments` admin-only. Steps in DEPLOY.md. Open after deploy: audit non-`reveal.*` audio filenames and public object ACLs (DEPLOY step 7); optional App Check on `checkAnswer`.
- [ ] (add here)
