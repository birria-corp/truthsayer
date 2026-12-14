# Deploy v6.1 (GitHub Desktop only, no Firebase steps for the website)

v6.1 changes only website files. Functions, rules and Cloud Shell are untouched.

## Steps
1. Open GitHub Desktop, repository **truthsayer**.
2. Click **Fetch origin**. If it says "Pull origin", click **Pull origin**. Always pull before copying files.
3. Unzip `Truthsayer-v6.1.zip` somewhere (Downloads is fine).
4. Copy these into your repo folder, replacing files when asked: `index.html`, `sw.js`, `version.json`, `README.md`, `CONTEXT.md`, `PUNCHLIST.md`, `DEPLOY-v6.1.md`.
5. GitHub Desktop shows the changed files. Summary box: `v6.1 - functional fixes, sign-in, auto backup`. Click **Commit to main**.
6. Click **Push origin**.
7. Wait about 2 minutes for GitHub Pages.
8. Open https://birria-corp.github.io/truthsayer/ and **reload twice**. First reload may show the old page; the second shows v6.1. Admin: Settings (gear) reads `v6.1 - up to date`.

## Mobile sign-in: what changed and what to check
Cause: the old code used "redirect" sign-in on phones. The site lives on github.io but Firebase signs in through firebaseapp.com. Current mobile browsers block the hand-back between those two sites, so you come back signed out with no error. v6.1 uses the popup method on phones too, and shows the real error in a message at the bottom of the screen.

**I could not test this on a real phone.** Test it first:
1. On the phone open the site, tap **Sign in**. A Google window should open, pick your account. You should return signed in.
2. If you see a message like `Sign-in failed [auth/...]`, send me the text in the brackets.
3. If a popup is blocked, the app tries the old redirect method; that one may still fail.

Check once in Firebase (about 1 minute, only if you see `auth/unauthorized-domain`):
Firebase console, project zeptrack-f8720, **Authentication**, **Settings**, **Authorized domains**. `birria-corp.github.io` must be in the list. If missing, click **Add domain**, type it, **Add**.

If the popup also fails on your phone, the lasting fix is to serve the app from Firebase Hosting instead of GitHub Pages (then sign-in stays on one site). That is a bigger change, tell me and I will write the steps one at a time.

## Auto backup
When you (admin) open the site signed in, 8 seconds later it downloads `truthsayer-library-<date>.json` if your last export was 4 or more days ago. The first time ever, it downloads right away. A toast says "Auto-backup saved". Manual export in Settings also resets the 4-day clock. The clock is stored per browser, so each device you sign in on backs up on its own.

## What to test
Signed out (private window):
- Library: type a film name that is a "Coming Soon" segment, it shows; type something else, it hides. Status filter Published hides Coming Soon, Scheduled shows only them.
- Click **Film** sort once: A to Z. Click again: Z to A.
- Open a segment, press **Esc**: closes. Open again, click the dark area outside: closes.
- Game and shared links still work.

Signed in as admin:
- Library: open a segment, **Edit**, change nothing, **Save**. Reopen: all text identical. (Existing segments are not rewritten.)
- Edit a segment: Closer and True story boxes appear with existing values. Change the Closer, Save, reopen: kept. Copy text ends with the closer.
- Edit, blank out an option, Save: message "Fill in or remove the blank option(s)", no save.
- Edit, press Esc: asks "Discard your changes?". Click outside while editing: nothing happens.
- Library: **Game** button on a card, then the Exit preview button: you land on the Library with that segment open (not the Game page).
- New Segment: Variant list has no Multi-Round. Leave an option blank, Save draft: blocked. Type an episode number and film that already exist: ID turns red "(already exists)", Save asks to confirm.
- New Segment: set Release Date to a future date, tap **Schedule**: saved as Scheduled. Today or earlier: message "Pick a future Release Date".
- Replace audio on a test segment, then play it on another device or after reload: the new audio plays.
- Update bar: after a future version, tap Update. Also appears when you come back to an old open tab after an hour.

## Rollback
GitHub Desktop, History tab, right-click the v6.1 commit, **Revert changes in commit**, Push origin. If a phone seems stuck, open `https://birria-corp.github.io/truthsayer/?nosw=1`.
