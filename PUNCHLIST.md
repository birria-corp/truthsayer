# Truthsayer Punch List

Started 2026-12-14 from perf audit. Status: [ ] open, [x] done, [~] waiting on a manual step, [-] skipped.

v6.1 (2026-12-14) built: functional items below marked (v6.1). v6.0 built: P1-P5, P7, P8 done. Details in README version history and CONTEXT "Performance design". Measured numbers are in the thread report; real-world timing on the live site not measured. Add new functionality items at bottom.

## Performance
- [x] P1 Shrink images: separate 192/512 icons (~15-40 KB), small header logo, WebP dashboard logo (icon.png 311 KB, logo-dashboard.jpg 71 KB)
- [x] P2 Firestore persistent local cache; render cached first; reload only changed doc after save; skip reload when auth change keeps same admin status (`_loadSegments` lines ~2517, 3171, 3342, 3681, 3776)
- [x] P3 Firebase SDK: modulepreload hints; lazy-import firebase-storage for admin upload only
- [x] P4 SW: stale-while-revalidate for index.html; rethink skipWaiting/clients.claim
- [x] P5 Search: debounce 150 ms, precompute lowercase search string per segment, content-visibility:auto on cards (`filterArchive`, `filterArchiveFull`)
- [-] P6 SKIPPED (conflicts with the single-file index.html standard; not measured as a bottleneck, and P1-P5 cover the load path; revisit only if index.html grows past ~250 KB) Lazy-load admin code as admin.js
- [x] P7 Manifest: real 192 + maskable icon; precache sw-register.js; drop hardcoded /truthsayer/ paths in sw.js
- [x] P8 Confirm list view doesn't create audio players per card
- [~] P9 (YOU delete, steps in DEPLOY-v6.0.md) Delete `_layouts/Claude outputs/` (v5.3/v5.4 zips, stale index.html ~1 MB)

## New functionality
- [x] Share links (v5.5): Share on library card, opened segment, game card. Link `https://birria-corp.github.io/truthsayer/#/play/<segmentId>`.
- [x] Per-segment link previews (v5.7, DEPLOYED, function `share` live): `share` Cloud Function serves OG tags ("The Truthsayer - <film>", logo og-image.jpg 1200x630, no spoilers) then redirects to #/play/<id>. Share button now emits the function URL. Deploy: DEPLOY-CLOUDSHELL.md part K. Trade-off: link is a long cloudfunctions.net URL; pretty URL would need a separate Firebase Hosting site.
- [x] Answer leak (v5.6, DEPLOYED and live): `checkAnswer` Cloud Function + sanitized `segmentsPublic` mirror, `segments` admin-only. Steps in DEPLOY.md. Open after deploy: audit non-`reveal.*` audio filenames and public object ACLs (DEPLOY step 7); optional App Check on `checkAnswer`.
- [ ] Escape Hatch integration (guide + cover note drafted for Matt (Haitch), not yet sent;, he picks option A link / B iframe / C embed+feed; v5.6 is live, v5.7 previews still undeployed). Option B/C: embed mode `#/embed/<pubId>` (chrome-free game card for iframe; check GitHub Pages can't set frame headers, so no X-Frame-Options issue, but test).
- [ ] Escape Hatch read function: `segmentsByEpisode?ep=N` + `segmentIndex` (sanitized fields only, CORS limited to escapehatchpod.com, cached). Needs deploy of v5.6 first.
- [ ] Escape Hatch: episodeNumber -> pubId JSON export for option A; decide CORS origins, App Check/rate limit on checkAnswer.
- [~] Welcome Message + Game-first landing (v5.8/v5.9, pushed; v5.9 supersedes v5.8: admin uploads welcome audio in Settings, no rules change, no transcript): Game tab first/default, Welcome Message button (click-only, transcript, graceful when file missing), How to play, Play Random Segment, Search Segments. TODO: host records audio and uploads it in Settings. Optional later: in-browser mic recording, Remove button. Optional: nav-bar Welcome button and 15 s variant from WELCOME-GREETING.md.
- [ ] (add here)

## Remaining open after v6.1: 10 (partly), 14, 15, 19, 20.
v6.3: 14, 15, 19 and 20 each have a known-open check in `tests/known-open.test.js` (reported, not gating). When fixing one, move its check into a gating suite.

## Functional review (2026-12-14, re-checked against v6.0)
Source: first review of v5.4 (22 findings). Status: FIXED = fixed by later version, OPEN, N/A.
1. FIXED (v5.6) Answers/unaired content leaked to public client. Now `segmentsPublic` mirror + `checkAnswer`.
2. FIXED (v5.6) Public search leaked answers. Public docs carry no fullText/trueStory for gated segments.
3. FIXED (v6.1) Coming Soon cards ignore search + status filter (`filterArchive`, `return true` before filters).
4. FIXED (v5.6) Firestore read rule: `segments` admin-only now.
5. FIXED (v6.1) Edit rebuilds `fullText` and drops `closer`; closer/trueStory not editable in UI.
6. FIXED (v6.1) No blank-option-text validation (Builder + Edit; `validateEntries`).
7. FIXED (v6.1) Builder: no Schedule button; Multi-Round selectable but no rounds editor.
8. FIXED (v6.1) Builder can create duplicate segmentId/episode (no collision check).
9. FIXED (v6.1) Update check only runs in admin Settings, not on load.
10. PARTLY FIXED (v6.0 persistent Firestore cache, SW stale-while-revalidate). Remaining: Firebase SDK from gstatic, so cold offline start still fails. Low.
11. FIXED (v6.1, needs phone test) Mobile redirect sign-in: `getRedirectResult(...).catch(()=>{})` swallows errors; may fail on github.io authDomain. Needs live test.
12. FIXED (v6.1) No Esc to close modal/settings; public view modal ignores outside click.
13. FIXED (v6.1) `exitPreview` opens modal but leaves Game view up.
14. OPEN (unverified after v5.9 Game-first) Game tab click mid-round resets to landing; audio not paused on tab change.
15. OPEN Game reveal shows only `revealText`; no `trueStory` fallback.
16. FIXED (v6.1) Replaced audio keeps same path/URL token, stale cache possible; no size limit.
17. N/A Remove audio leaves orphan file; accepted, confirm text says so.
18. FIXED (v6.1) Film sort first click is Z→A.
19. OPEN Bulk: no `status` enum check; 250 ms sleep per row; `.json` check case-sensitive.
20. OPEN Count includes Coming Soon; modal badge shows raw `scheduled` after air date.
21. FIXED (v6.0) Manifest icons split any/maskable, real 192.
22. FIXED (v6.1) Auto-export on mount (4+ days) not implemented. shared-context.md not found: N/A.
