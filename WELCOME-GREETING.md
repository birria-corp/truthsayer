# Welcome Greeting — The Truthsayer

Drafted 2026-12-14. Voice source: 50 highest episodeNumber segments (eps 281-334) in the library export, plus CONTEXT.md. Recurring moves used: "Time for the Truthsayer", "Here ends the Truthsayer", "which of these...", dry one-line jokes, second-person host address. No answers, spoilers, or show facts beyond what the app does. Needs host read-through: lines marked [HOST] are the ones most worth rewording in your own voice.

## Final script (host-approved text, verbatim, updated 2026-12-14 for v5.8 UI)

> Welcome, Truth Seekers and Escape Hatch Listeners, to the Truthsayer Archives. [pause]
>
> Here's how this works. Hit Play Random Segment, and a Truthsayer segment from the archives will pop up. Read or listen to the setup, pick your answer, then hear the reveal. Your job is to find the Truth. [pause]
>
> Want a specific movie? Use Search Segments to find any segment by episode, film or subject. [pause]
>
> And the Library holds every segment I've done. Sort by episode, film or release date, and play them in any order. [pause]
>
> To attempt seeing Truth without knowing Falsehood is to see the Light without knowing Darkness. It cannot be. [pause]
>
> It's time to face the Truthsayer.

This exact text is also the on-page transcript for the button's `<details>`.

## 15-second variant

> Welcome Truth Seekers and Escape Hatch Listeners, to the Truthsayer Archives. Hit The Game for a random segment and find the Truth. Use Search for a film or subject, or browse the full Library. It's time to face the Truthsayer.

## Pacing and pauses

- Target 150-160 wpm, relaxed, dry. Slightly slower than a segment read: new listener, no context.
- Pauses: 0.6 s after "Welcome to the Truthsayer"; 0.4 s after each of the three feature sentences; 0.8 s before the closer. Breath, not silence.
- Opening line warm and loud, like a podcast open. Deliver the Dune line slow and grave, then lift on the closer.
- Stress the three nouns: The Game, Search, The Library. Those match the app's nav labels (The Library / The Game tabs) so users can find them.
- Say "find the Truth" with a beat of weight.
- Leave 0.5 s of room tone at head and tail so crossfade or replay does not clip.
- Export: MP3 128 kbps mono, normalize about -16 LUFS to match segment audio. Target size under 500 KB.

## Welcome Message button — spec

**Placement.** Top nav bar, right side, next to the sign-in control: a small button labelled "Welcome" with a speaker icon. Also repeated on the Game landing screen (`#game-landing`) under "Click to Play" as a text link, since that is where first-timers stall. Not shown inside an active game card.

**Audio file.** `welcome.mp3` in repo root beside `icon.png` (same origin, GitHub Pages, no Firebase auth needed). Add to the precache list in `sw.js` and bump versions per standard. Optional 15 s variant `welcome-short.mp3`, offered after first play or on small screens.

**First-visit behavior.** localStorage key `TS_welcomeSeen`. Not set: the button pulses (CSS only, respects `prefers-reduced-motion`) and a small dismissible callout reads "New here? Hear a 40-second welcome." Never autoplay. Click plays and sets `TS_welcomeSeen=1`. Dismissing the callout also sets it. When set: button stays, no pulse, no callout.

**Autoplay rules.** Browsers block autoplay with sound until a user gesture. So playback only starts from a click/tap on the button, via a single shared `Audio` element (reuse the app's existing player if the library already has one, so welcome and segments cannot overlap). Starting a game or any segment stops the welcome. Handle `play()` rejection with a toast ("Tap again to play") using the standard toast pattern.

**Accessibility.** Button is a real `<button>` with `aria-label="Play welcome message"`, toggles to Pause with `aria-pressed`. Include the full final script above as the transcript in a collapsible `<details>` ("Read the welcome") next to the button so audio is never the only channel. Optional later: timed captions via a `<track kind="captions">` WebVTT if switched to a `<video>`/`<audio>` with track support. Respect reduced motion; visible focus ring.

**Other.** Replay always available. No analytics. Do not add the welcome to the library list or the Firestore segment collections; it is a static asset.

## To produce the audio

Host records the final script (Escape Hatch voice for consistency) and delivers `welcome.mp3`. Alternative: any TTS read, but a host read matches the segments.
