# Deploy v6.0 (GitHub Desktop only, no Firebase steps)

v6.0 changes only the website files. Functions, rules and Cloud Shell are untouched.

## Steps
1. Open GitHub Desktop, repository **truthsayer**.
2. Click **Fetch origin**. If it says "Pull origin", click **Pull origin**. Always pull before copying files.
3. Unzip `Truthsayer-v6.0.zip` somewhere (Downloads is fine).
4. Copy these into your repo folder, replacing files when asked:
   - `index.html`, `sw.js`, `sw-register.js`, `manifest.json`, `version.json`
   - `icon.png` (replaced, now smaller)
   - New files: `icon-96.png`, `icon-192.png`, `icon-maskable-192.png`, `icon-maskable-512.png`, `logo-dashboard.webp`
   - Keep `logo-dashboard.jpg` and `og-image.jpg` as they are (do not delete them)
   - Docs: `README.md`, `CONTEXT.md`, `PUNCHLIST.md`, `DEPLOY-v6.0.md`
5. Optional cleanup (P9): in the repo folder delete the folder `_layouts` (it only holds `Claude outputs`). See "Delete list" below.
6. GitHub Desktop shows the changed files. Summary box: `v6.0 - performance`. Click **Commit to main**.
7. Click **Push origin**.
8. Wait about 2 minutes for GitHub Pages.
9. Open https://birria-corp.github.io/truthsayer/ and **reload twice**. The first reload may still show the old page (that is the new speed-up working); the second shows v6.0. Settings (gear) should read `v6.0 - up to date`.

## Delete list (P9, you do this, nothing here was deleted for you)
Delete the whole folder `_layouts` from the repo folder. It contains only:
- `Claude outputs/1f20aa18-index.html` (old copy of the app)
- `Claude outputs/README-app-blueprint.md`
- `Claude outputs/Truthsayer-v5.3.zip` and `Truthsayer-v5.4.zip`
- `Claude outputs/ep-323-the-lost-boys-1988.json`

About 1 MB. Jekyll never published `_layouts`, so this only shrinks the repo, the live site is unaffected. First check that `ep-323-the-lost-boys-1988.json` is not your only copy of that segment.

## What to test
Signed out (private window):
- Game page loads, Play Random Segment works, Welcome Message button works.
- A shared link `https://birria-corp.github.io/truthsayer/#/play/<id>` opens that game. Submitting a guess shows right/wrong.
- Library search: type a film name, list filters after a short pause.
- Logos look sharp (header, game card, library).

Signed in as admin:
- Library shows drafts and all segments.
- Edit a segment, change the topic, Save: the library shows the new topic right away. Reload: still the new topic.
- Upload audio on a test segment (first upload loads a little extra, that is expected).
- Sign out: Library falls back to published segments only.

Update path (after a future version): an "Update" bar appears at the bottom a few seconds after load. Tap Update.

## If something looks stuck on an old version
Open `https://birria-corp.github.io/truthsayer/?nosw=1`. That removes the service worker and cached files on that device.
Last resort for everyone: in `version.json` set `{ "version": "6.0", "killSW": true }`, push, then remove `killSW` in the next push.

## Rollback
GitHub Desktop, History tab, right-click the v6.0 commit, **Revert changes in commit**, Push origin.
