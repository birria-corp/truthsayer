# The Truthsayer × escapehatchpod.com — Integration Guide

Audience: Matt (Haitch), who built https://escapehatchpod.com/.
Status date: 2026-12-14. Items marked **[to build]** do not exist yet; **[not deployed]** means built but not live.

## 1. What Truthsayer is

A weekly Escape Hatch segment. The host reads a short setup about a film, then gives several claims. One is true, the rest are invented. Listeners guess, then hear the reveal. The web app (PWA) is a library of every segment plus a "Game" mode.

- Live app: https://birria-corp.github.io/truthsayer/
- Hosting: GitHub Pages (static) + Firebase (Firestore, Storage, Cloud Functions, Google sign-in for the owner only).
- About 166 segments, episodes 137–321 with gaps. One segment per episode at most.

## 2. Your site, as I understand it (please correct me)

Static site on Vercel. Episodes render from `eh-data.js`, with keys like `EH-9-309`. Pages: `episode.html?key=EH-9-309`. The last number in the key is the episode number.

**Mapping rule:** Truthsayer `episodeNumber` (an integer, e.g. 309) = the trailing number in your episode key. `EH-9-309` → `309`. Segment film titles use the same style as yours, e.g. `Eyes Wide Shut (1999)`, so film title is a fallback match. Always match on episode number first.

## 3. Data: what is public and what is not

Two Firestore collections matter. Firebase project id: `zeptrack-f8720` (shared with another app of mine; ignore anything else you see there).

| Collection | Who can read | Contents |
|---|---|---|
| `segmentsPublic` | Anyone, read-only, no sign-in | Sanitized copy. Safe to show. |
| `segments` | Owner only | Master copy with answers. You will never touch this. |
| `segmentKeys` | Server only | Internal lookup. |

Fields on a `segmentsPublic` document (aired segments):

`pubId, status, aired, segmentId, film, topic, variant, episodeNumber, tsNumber, airDate, setupText, entries[{text}], gated, playable, questionAudioUrl, specialAudioUrl`, and for multi-round variants `rounds[{roundId,title,questionText,options[{text}]}]`.

Meaning of the flags:
- `aired: false`: teaser only (`film`, `episodeNumber`, `tsNumber`, `airDate`). Show nothing else. Segments go live automatically on their air date (America/Chicago).
- `gated: true`: there is a correct answer. The reveal text, true story and reveal audio are **not** in the document. They come back only from `checkAnswer` after a guess.
- `gated: false`: monologue-style segment with nothing to guess; reveal fields are public.
- `playable: false`: do not offer a guessing game, just show the content.
- `entries[].isTrue` is never public. Don't expect it.
- `pubId` is the public id used in all links and API calls. It is not the internal doc id.

**Status:** `segmentsPublic` and `checkAnswer` (app v5.6) are live. The share-preview function (v5.7) is built but not deployed yet.

## 4. How answers are checked (and why)

The browser never receives the answers. A guess is sent to a Cloud Function that compares it server-side.

- Function: `checkAnswer`, region `us-central1`, Firebase callable (HTTPS).
- URL: `https://us-central1-zeptrack-f8720.cloudfunctions.net/checkAnswer`
- Request: `POST`, `Content-Type: application/json`, body `{"data":{"id":"<pubId>","choice":<index into entries>}}`
- Response: `{"result":{"correct":bool,"correctIdx":[int],"revealText":"...","trueStory":"...","revealAudioUrl":"https://..." | null}}`
- Errors: standard callable error body (`invalid-argument` bad id/choice, `not-found` unknown or unaired segment, `failed-precondition` no answer on file).
- `revealAudioUrl` is a signed link that expires in about one hour. Do not cache it.
- CORS is open to any origin, so your pages can call it from the browser.
- Limits: capped at 10 instances; no per-user rate limit or App Check yet. Please don't loop it.

If you use the Firebase JS SDK instead: `httpsCallable(getFunctions(app,'us-central1'),'checkAnswer')({id,choice})`.

## 5. Your three options — you choose

I'm not picking for you. Each option builds on the one before it, so you can start with A and move up later.

| | **A. Link or button** | **B. Embedded game (iframe)** | **C. Embed + data feed (your own UI)** |
|---|---|---|---|
| What listeners see | A "Play the Truthsayer" button on the episode page. Opens my app in a new tab on that episode's game card. | The game card playing right on your episode page: setup, options, guess, reveal, audio. My styling. | Whatever you design: your look, your layout, your placement, your badges on episode lists. |
| Your effort | Minutes per page. One link, shown only when a segment exists. | Low. Paste one iframe snippet into the episode template. | Highest. You build the UI, call my read feed, and call `checkAnswer` for guesses. |
| My effort | None. Works today. I send you an `episodeNumber → id` list. | I build an embed mode, `#/embed/<id>` **[to build]**. | I build the embed mode (optional) plus a read endpoint with CORS for your domain **[to build]**. |
| What I grant | Nothing. | Nothing beyond allowing your domain to frame it. | Public read-only access to sanitized segment data and the answer checker. No accounts, no write access. |
| Control | Mine. | Game logic and fixes mine; you pick placement and size. | Yours for presentation; the contract (fields below) is mine. |
| Risks | Leaves your site; lower engagement. | Fixed look; iframe height; some privacy blockers dislike iframes. | I can't change the data fields without telling you; more testing; guess traffic is yours to design responsibly. |
| Ready | Now | After I build embed mode | After I build the feed |

### Details for each

**A. Link.** `https://birria-corp.github.io/truthsayer/#/play/<id>` opens that segment's game card, signed out, no answers in the link. When v5.7 ships, social buttons can use `https://us-central1-zeptrack-f8720.cloudfunctions.net/share/<id>`, which gives a preview with the film name and logo, then redirects. `<id>` is the public id (`pubId`), not an internal one.

**B. iframe.** Once built:
`<iframe src="https://birria-corp.github.io/truthsayer/#/embed/<id>" width="100%" height="520" loading="lazy" title="The Truthsayer"></iframe>`
Don't iframe the full app today; it's a full-page app with tabs and owner sign-in.

**C. Data feed.** Planned feed (read-only, JSON, CORS limited to your domains):
- `GET segmentIndex` → `[{episodeNumber, id, film, aired}]` for badges on episode lists.
- `GET segmentsByEpisode?ep=309` → one sanitized segment with the fields in §3.
- Guesses: call `checkAnswer` (§4).
Until the feed exists, you can prototype against public Firestore reads of `segmentsPublic`:
`GET https://firestore.googleapis.com/v1/projects/zeptrack-f8720/databases/(default)/documents/segmentsPublic?pageSize=300`
That returns Firestore's typed JSON and ties you to my storage layout, so treat it as a prototype path, not the final one.

## 6. Rules that apply to every option

- Read-only and anonymous. No keys or accounts are issued. No write access is granted.
- Aired segments only; unaired ones appear as a teaser (film, episode, air date) or not at all, your call.
- Reveal audio only arrives through `checkAnswer`; please don't try to link around it. Question and special audio URLs are for in-page playback on your episode pages, not for re-hosting.
- Don't call `checkAnswer` except for a real listener's guess. There is no rate limit or App Check yet; I'll add one if traffic or abuse needs it.
- Anything beyond that (e.g. you pushing episode data to me) would be a separate, scoped arrangement. Nothing like it exists.
- The Firebase web config is visible in the app's page source and isn't secret, but please use only the pieces described here.

## 7. Reply with your pick

Copy this block into your reply:

```
Option:            A / B / C   (or "A now, B/C later")
Episode mapping:   Is the number at the end of the key (EH-9-309 → 309) always the episode number?  Y / N
Which episodes:    all with a segment / only new ones from ___ onward / specific list
Placement:         e.g. below the player, in its own tab, ___
Domains:           escapehatchpod.com, www.?, preview/staging URLs?
Credit/back-link:  OK to show "The Truthsayer" with a link to the app?  Y / N
Unaired teasers:   show / hide
Your timeline:     ___
Questions:         ___
```

## 8. What happens next

I deploy anything not yet live (v5.7 previews), build what your option needs (embed mode for B and C, the feed for C), send you an `episodeNumber → id` list or the endpoint URLs, and tell you when it's ready to test.
