# Deploy v5.6 from your browser (Google Cloud Shell)

No installs on your computer. Cloud Shell is a terminal inside the Google Cloud console, already signed in as you. Total time: about 20 minutes, mostly waiting.

You need: `truthsayer-functions-v5.6.zip` (from Claude) and the v5.6 site files for GitHub Desktop.

## Part A: back up (2 min)
1. Open the live app (https://birria-corp.github.io/truthsayer/), sign in as admin, Settings → **Export Library JSON**. Keep the downloaded file.

## Part B: open Cloud Shell and upload the zip (3 min)
1. Go to https://console.cloud.google.com/?project=zeptrack-f8720 and sign in with the account that owns the project (the one that shows `spencerkane7@cloudshell`).
2. Top right, click the **terminal icon** (">_", "Activate Cloud Shell"). Click **Continue/Authorize** if asked. A terminal opens at the bottom.
3. In the terminal's top-right, click **⋮ (More)** → **Upload** → choose `truthsayer-functions-v5.6.zip` → **Upload**. Wait for "Upload complete".

## Part C: install (2 min). Paste this whole block, press Enter
```
gcloud config set project zeptrack-f8720 && unzip -oq ~/truthsayer-functions-v5.6.zip -d ~/ts-deploy && cd ~/ts-deploy/functions && npm install && npm test && cd ..
```
Success: the last lines say `# pass 9` and `# fail 0`. Warnings about "deprecated" packages are normal.

## Part D: sign in the Firebase tool (1 min)
```
firebase login --no-localhost
```
- Answer `n` if it asks about usage data (either answer is fine).
- It prints a long https link. Click it, choose your Google account, **Allow**.
- The page shows a code. Copy it, paste it into the terminal, press Enter.
- Success: `✔ Success! Logged in as ...`.

(If `firebase: command not found`, run `npm install -g firebase-tools` and try again.)

## Part E: deploy the functions (5-10 min)
```
cd ~/ts-deploy && firebase deploy --only functions --project zeptrack-f8720
```
Questions it may ask:
- Enable APIs (Cloud Build, Artifact Registry, Eventarc, Cloud Scheduler…): it usually does this itself. If asked, answer **Y**.
- "How many days to keep container images" (cleanup policy): type `1`, Enter.
- Anything about overwriting/deleting other functions: answer **N** and stop; tell Claude (ZepTrack may have its own functions; this deploy only touches the four below).

Success looks like: `✔ Deploy complete!` and four functions listed: `syncPublicSegment`, `promoteScheduled`, `rebuildPublicSegments`, `checkAnswer`.

Common errors:
| You see | Do |
|---|---|
| `Permission denied while using the Eventarc Service Agent` or `...service account... try again in a few minutes` | First-deploy delay. Wait 3 minutes, run the same deploy command again. |
| `Billing account ... not configured` | Blaze not attached to this project. Check console → Billing. |
| `Firestore ... location ... trigger region` / region mismatch | Tell Claude the Firestore location (console → Firestore → Settings). |
| `Could not authenticate` | Repeat Part D. |
| Node/runtime version error | Copy the message to Claude. |
| One function fails, others succeed | Run the same deploy command again once. If it still fails, send Claude the message. |

## Part F: allow signed audio links (1 min)
```
gcloud iam service-accounts add-iam-policy-binding 791166858370-compute@developer.gserviceaccount.com --member="serviceAccount:791166858370-compute@developer.gserviceaccount.com" --role="roles/iam.serviceAccountTokenCreator" --project=zeptrack-f8720
```
Success: prints `bindings:` ... and `etag:`. If it says the service account does not exist, tell Claude (the function logs show which account it runs as).

## Part G: push the site, then fill the public copy (10 min)
Do this in GitHub Desktop. Use `Truthsayer-v5.6.zip` (all site files).
1. Open **GitHub Desktop**, select the **truthsayer** repository, click **Fetch origin**, then **Pull origin** if it offers it. Always pull first.
2. Click **Repository → Show in Explorer** (Mac: Show in Finder) to open the repo folder.
3. Unzip `Truthsayer-v5.6.zip` anywhere, open the unzipped folder, select everything inside, copy, and paste into the repo folder. Choose **Replace the files in the destination** when asked. Don't delete anything.
4. Back in GitHub Desktop the left side lists changed files: `index.html`, `sw.js`, `version.json`, the new `functions/` files, `firebase.json` and others. If `Claude outputs` files appear, leave them as they are.
5. Bottom left, in **Summary** type: `v5.6 — server-side answer checking`. Click **Commit to main**.
6. Click **Push origin** (top). Wait about 2 minutes for GitHub Pages.
7. Open https://birria-corp.github.io/truthsayer/ and reload twice. The header (or Settings) should say **v5.6**.
8. Sign in as admin, **Settings → Rebuild public mirror → Run**. Success: `Mirror: 166 written, 0 unchanged...`. Visitors see an empty list from the push until this finishes, so do step 8 right away.

## Part H: check signed out (3 min)
Open a private/incognito window on the live app and check: the library lists segments, Game works, a guess shows the reveal and the A audio plays, a "Coming Soon" card shows only title and date.

## Part I: close the old doors (5 min). This is the step that stops the leak
1. https://console.firebase.google.com → project **zeptrack-f8720** → **Firestore Database → Rules**. Replace the `match /segments/{segmentId} { ... }` block with the two blocks from `firestore.rules` (`segments` admin-only, `segmentsPublic` public read). Leave ZepTrack's blocks alone. **Publish**.
2. **Storage → Rules**: replace the `match /segments/{segmentDoc}/{fileName}` block with the one in `storage.rules`. **Publish**.
Send Claude a screenshot of each rules page before you publish if you are unsure.

## Part J: lock reveal audio (5 min, back in Cloud Shell)
First do Part H again, and confirm A audio still plays after Part I.
Dry run, changes nothing:
```
cd ~/ts-deploy/functions && node scripts/lock-reveal-audio.js
```
Paste the summary lines to Claude. If Claude says go:
```
node scripts/lock-reveal-audio.js --apply
```
Test A audio again signed out. Undo any time with `node scripts/lock-reveal-audio.js --restore` (run from the same folder; keep the two `reveal-*-backup.json` files it creates).
Do not run `--revoke-tokens` unless Claude says to.

## If something looks wrong
Stop and send Claude the exact text. Nothing here deletes data; the segments themselves are never edited.

## Part K: link previews for shared segments (v5.7)
Share links now open a small page that chat apps read for the preview ("The Truthsayer - The Iron Giant (1999)" plus the logo), then sends people to the game. Aired segments show their film; drafts and unaired segments show only "The Truthsayer".

1. **Redeploy the functions.** In Cloud Shell, upload the new `truthsayer-functions-v5.7.zip` (⋮ → Upload), then paste:
```
rm -rf ~/ts-deploy && unzip -oq ~/truthsayer-functions-v5.7.zip -d ~/ts-deploy && cd ~/ts-deploy/functions && npm install && npm test && cd .. && firebase deploy --only functions --project zeptrack-f8720
```
Success: `✔ Deploy complete!` and a fifth function `share`. The other four say "no changes" or update; that's fine.
2. **Check it.** Paste this (replace nothing; it uses any real id from the Firestore `segmentsPublic` collection, or just test the generic page):
```
curl -s https://us-central1-zeptrack-f8720.cloudfunctions.net/share/00000000000000000000 | grep og:title
```
Success: `<meta property="og:title" content="The Truthsayer">`. If you get an HTML error page or 404, send Claude the output.
3. **Push the site** with GitHub Desktop as in Part G, using `Truthsayer-v5.7.zip`. It includes the new `og-image.jpg`; make sure it appears in the changed files.
4. **Try it.** In the live app press Share on the Iron Giant card and paste the link into Slack. Slack caches previews: if you already pasted an old link, use a different segment to test, or wait.
5. Old v5.6 links (`.../#/play/<id>`) keep working in the app; they just show the generic preview.

## Part L: if the browser says "blocked by CORS" or a function call fails instantly
That message usually means Google rejected the call before the function ran (the function isn't set to allow public calls), or the function crashed on start. Paste this diagnostic block in Cloud Shell:
```
for f in checkanswer rebuildpublicsegments share; do echo "== $f"; gcloud run services get-iam-policy $f --region us-central1 --project zeptrack-f8720 --format="value(bindings.members)"; done; curl -s -i -X POST https://us-central1-zeptrack-f8720.cloudfunctions.net/checkAnswer -H 'Content-Type: application/json' -d '{"data":{"id":"x","choice":0}}' | head -15
```
How to read it:
- Each `== name` should list `allUsers`. If one is blank, go to the fix below.
- The `curl` should answer `HTTP/2 404` with `Segment not available`. That is healthy. `403` with "Forbidden" means not public. `500`/`503` means the function crashed: paste the output to Claude.

Fix (makes the three functions publicly callable; they still check admin / aired inside):
```
for f in checkanswer rebuildpublicsegments share; do gcloud run services add-iam-policy-binding $f --region us-central1 --project zeptrack-f8720 --member=allUsers --role=roles/run.invoker; done
```
Run the diagnostic again. If the fix prints `One or more users named in the policy do not belong to a permitted customer` (an organisation policy forbids public access), stop and send that message to Claude. That needs someone with organisation-policy admin rights to allow this project.

## Part M: finish locking reveal audio (the files in `ep-…-film` folders)
Why: older audio was uploaded into folders named after the episode (`ep-231-constantine/`) instead of the app's random ids, so the first run missed them. The new script matches by episode name and by the link stored on each segment.

1. In Cloud Shell: **⋮ → Upload** `truthsayer-functions-v5.7.zip`. Then paste this block. It prepares a fresh copy and brings your backup files along:
```
rm -rf ~/ts-deploy && unzip -oq ~/truthsayer-functions-v5.7.zip -d ~/ts-deploy && cp ~/truthsayer/functions/reveal-*-backup.json ~/ts-deploy/functions/ ; cd ~/ts-deploy/functions && npm install && node scripts/lock-reveal-audio.js
```
That last command is the **dry run**. It changes nothing. It can take a few minutes. Do not press Ctrl+C. Wait until the prompt `$` comes back.
2. Send Claude the summary: lines like `answer: N (still public: N)`, `orphan ...`, `monologue (left alone) ...`.
3. When Claude says go, paste:
```
cd ~/ts-deploy/functions && node scripts/lock-reveal-audio.js --apply
```
Success: `Protected files still public (should be 0): 0`.
4. Test: signed out, answer a segment and play the A audio. Also try a raw link: `https://storage.googleapis.com/zeptrack-f8720.firebasestorage.app/segments/ep-300-the-shining/reveal.mp3` should now say Access Denied.
Undo: `cd ~/ts-deploy/functions && node scripts/lock-reveal-audio.js --restore`.

## Part N: redeploy functions only (v5.7.1, preview text change)
Only the `share` function changed. No GitHub push needed. Upload `truthsayer-functions-v5.7.1.zip` (⋮ → Upload), then paste this one block. It keeps your reveal backup files:
```
mkdir -p ~/ts-backups && cp -n ~/ts-deploy/functions/reveal-*-backup.json ~/truthsayer/functions/reveal-*-backup.json ~/ts-backups/ 2>/dev/null; rm -rf ~/ts-deploy && unzip -oq ~/truthsayer-functions-v5.7.1.zip -d ~/ts-deploy && cp ~/ts-backups/reveal-*-backup.json ~/ts-deploy/functions/ 2>/dev/null; cd ~/ts-deploy/functions && npm install && npm test && cd .. && firebase deploy --only functions --project zeptrack-f8720
```
Success: `✔ Deploy complete!`. Slack caches old previews, so test with a segment link you haven't pasted before, or wait a while.
