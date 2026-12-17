# Deploy v6.2 (Event page, GitHub Desktop only)

v6.2 adds a hidden Event page for a QR code. Changed files: `index.html`, `sw.js`, `version.json`, `README.md`, `CONTEXT.md`, `DEPLOY-v6.2.md`. No Firebase, rules or function changes.

## QR code URL

```
https://birria-corp.github.io/truthsayer/#/event
```

Keep the `#/event` at the end. Once the QR is printed this URL cannot change.

## Steps
1. GitHub Desktop, repository **truthsayer**, click **Fetch origin** (Pull origin if offered).
2. The changed files already sit in the local folder. Review them in the Changes list.
3. Summary box: `v6.2 - Event page`. Click **Commit to main**. Keep this as one commit so it can be reverted cleanly.
4. Click **Push origin**. Wait about 2 minutes.
5. Open the live site and **reload twice** (first reload may show the old page). Admin: Settings (gear) reads `v6.2 - up to date`.

## Upload the audio (once, as admin)
1. Download the clip from Google Drive. Use .mp3 (128 kbps mono), under about 1 MB.
2. Sign in on the live site. Open Settings (gear), section **Event Page**, click **Upload audio**, pick the file.
3. Status reads "Uploaded". Open `.../#/event` in a private window: the **Play Message** button shows.
No upload, no play button for visitors. Replace the clip the same way (**Replace audio**).

## Page text and buttons (final copy is in)
Title, one line of text, a gold **Email to Enlist Them** button, one line of text, and an outline **Enter the Truthsayer Archives** button (opens the Game landing). The email button builds the mail link in JavaScript on tap, so the full address is not in the page source. Subject line: "Escape Hatch Voicemailers". It needs a mail app on the phone. To change the address or subject, edit `eventEmail()` in `index.html`.

## Who sees the Event tab
| Visitor | Event tab |
|---|---|
| Opens the QR link (`#/event`) | Yes, for the rest of that browser session |
| Normal visitor | No |
| Admin signed in | Always |

Hidden is not secret: anyone with the link can open the page. The repo is public, so keep sensitive text out.

## Test before printing
- Private window, open the QR URL on a phone over cellular (not Wi-Fi), iPhone and Android: Event tab active, text readable, Play works with one tap, Email to Enlist Them opens a draft to you with the subject filled in (test on a phone with and without a mail app), Enter the Truthsayer Archives opens the Game landing with its Welcome Message.
- Private window, open the plain site URL: no Event tab.
- Admin: Event tab visible after sign-in.

## Revert
- Quick hide: in `index.html` set `const EVENT_TAB_ENABLED = false;`, bump the version, push. Tab and route are gone for everyone, admin included.
- Full revert: GitHub Desktop, History, right-click the v6.2 commit, **Revert changes in commit**, push. (Bump the version again if you want installed copies to refresh.)
