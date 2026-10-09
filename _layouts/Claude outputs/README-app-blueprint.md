# Single-File PWA Blueprint: GitHub Pages + Firebase

This guide describes a pattern for building small web apps that need no servers, no build tools, and no frameworks. It covers how to structure the repository, version and deploy with GitHub, cache the app with a service worker, and store data and files in Firebase.

Use it as a starting template. Replace names like `myapp` and `MYAPP_` with your own.

## Architecture

| Layer | Tool | Role |
|-------|------|------|
| App | One `index.html` file | All HTML, CSS, and JavaScript inline. No build step. |
| Hosting | GitHub Pages | Serves the repository as a static website for free. |
| Offline and install | Service worker and web manifest | Makes the app installable on phones and caches it for fast loads. |
| Database | Cloud Firestore | Stores records as JSON-like documents. |
| Files | Firebase Storage | Stores uploads such as audio or images. |
| Sign-in | Firebase Authentication | Identifies the admin who can write data. |
| Source control | Git and GitHub Desktop | Tracks every version and publishes on push. |

The browser talks to Firebase directly. Security comes from Firebase security rules, not from hiding code.

## Repository structure

```
myapp/
├── index.html        # The entire app
├── version.json      # Current version number, read by the update checker
├── sw.js             # Service worker (caching and offline support)
├── sw-register.js    # Registers the service worker (optional; can be inline)
├── manifest.json     # PWA install settings: name, icons, colors
├── icon-192.png      # App icons referenced by manifest.json
├── icon-512.png
├── firestore.rules   # Reference copy of database security rules
├── storage.rules     # Reference copy of file storage security rules
├── README.md         # What the app does and how to update it
└── CONTEXT.md        # Notes for resuming work with an AI assistant
```

### Why one HTML file

A single file is easy to read, easy to hand to an AI assistant, and impossible to deploy halfway. Keep it organized with clear comment banners such as `/* ===== Settings ===== */`. Split code out only when the file gets hard to navigate.

## Host on GitHub Pages

1. Create a GitHub repository and add `index.html`.
2. In the repository, go to **Settings > Pages**.
3. Under **Source**, select **Deploy from a branch**, choose `main`, and select `/ (root)`.
4. Wait a minute or two. The app is live at `https://USERNAME.github.io/REPO/`.

Every push to `main` redeploys the site automatically.

## Versioning

Store the version number in three places and change all three in the same commit:

| Location | Example | Purpose |
|----------|---------|---------|
| `index.html` | `const APP_VERSION = '1.4';` | The version the running app believes it is. |
| `version.json` | `{ "version": "1.4" }` | The version currently published. |
| `sw.js` | `const CACHE_VERSION = 'myapp-v1.4';` | Forces phones to drop the old cache. |

If these drift apart, users can get stuck on an old version or see an update prompt that never clears.

Use simple `MAJOR.MINOR` numbers. Bump the minor number for each release and the major number for big rewrites.

### Update checker

On load, the app compares its own version to the published one and tells the user when a newer version exists:

```js
async function checkForUpdate() {
  try {
    const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const { version } = await res.json();
    if (version !== APP_VERSION) {
      showToast(`Update available (v${version}). Tap to reload.`, () => location.reload());
    }
  } catch (e) {
    // Offline or not found: stay quiet.
  }
}
checkForUpdate();
```

The `?t=` query string and `cache: 'no-store'` prevent the browser from returning a stale copy.

## Service worker

The service worker sits between the app and the network. It makes the app load instantly, work offline, and qualify as installable.

Caching strategy:

- **Network-first** for `index.html`, `version.json`, and `sw.js`, so users get new releases as soon as they're online.
- **Cache-first** for everything else, such as icons and fonts, because those rarely change.
- **Purge old caches** on activation, so each version starts clean.
- **Same-origin only.** Let Firebase and other third-party requests pass through untouched.

```js
// sw.js
const CACHE_VERSION = 'myapp-v1.4';
const PRECACHE = ['./', './index.html', './manifest.json', './icon-192.png'];
const NETWORK_FIRST = ['/', '/index.html', '/version.json', '/sw.js'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  const isNetworkFirst = NETWORK_FIRST.some((p) => url.pathname.endsWith(p));

  if (isNetworkFirst) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req))
    );
  } else {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});
```

Register it at the bottom of `index.html`:

```html
<script>
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
  }
</script>
```

### Web manifest

`manifest.json` tells phones how to install the app:

```json
{
  "name": "My App",
  "short_name": "MyApp",
  "start_url": "./",
  "display": "standalone",
  "background_color": "#111111",
  "theme_color": "#111111",
  "icons": [
    { "src": "icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

Link it in the `<head>` of `index.html`:

```html
<link rel="manifest" href="manifest.json">
```

## Set up Firebase

### Create the project

1. Go to the [Firebase console](https://console.firebase.google.com/) and create a project.
2. Under **Project settings > General**, add a **Web app**. Firebase shows a `firebaseConfig` object. Copy it.
3. Enable the services you need:
   - **Firestore Database:** create a database in production mode.
   - **Storage:** create a default bucket, if you store files.
   - **Authentication:** enable the **Google** sign-in provider.
4. Under **Authentication > Settings > Authorized domains**, add `USERNAME.github.io`.

### Connect the app

Load the Firebase SDK as ES modules from Google's CDN. No install step needed. Check the [Firebase release notes](https://firebase.google.com/support/release-notes/js) for the current version number.

```html
<script type="module">
  import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
  import { getFirestore, collection, getDocs, addDoc, updateDoc, doc, query, where }
    from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
  import { getStorage, ref, uploadBytes, getDownloadURL }
    from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js';
  import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged }
    from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

  const firebaseConfig = { /* paste from the console */ };
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const storage = getStorage(app);
  const auth = getAuth(app);
</script>
```

The `firebaseConfig` values are safe to commit to a public repository. They identify the project; they don't grant access. The security rules decide who can read and write.

### Data model

Firestore stores **documents** inside **collections**. A typical layout:

```
records (collection)
└── {autoId} (document)
    ├── title: "Example"
    ├── status: "draft" | "scheduled" | "published"
    ├── publishDate: "2026-10-06"
    ├── createdAt: <timestamp>
    └── audioUrl: "https://firebasestorage.googleapis.com/..."
```

Recommendations:

- Give each record a readable, stable ID field in addition to the auto-generated document ID, for example `ep-12-some-title`. This makes imports and edits safe to match.
- Use a `status` field to control what the public sees.
- Store dates as `YYYY-MM-DD` strings in local time if you only compare by day. This avoids time-zone surprises.
- Don't store personal data, such as email addresses, in public documents.

### Store files

Upload files to a path keyed by the document they belong to, then save the download URL on the document:

```js
async function uploadFile(docId, file) {
  const fileRef = ref(storage, `records/${docId}/${file.name}`);
  await uploadBytes(fileRef, file);
  const url = await getDownloadURL(fileRef);
  await updateDoc(doc(db, 'records', docId), { audioUrl: url });
  return url;
}
```

### Security rules

Rules are the real security boundary. Lock writes to your own account by user ID (UID). Find your UID under **Authentication > Users** after you sign in once.

Firestore rules:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null && request.auth.uid == 'YOUR_UID';
    }
    match /records/{id} {
      allow read: if isAdmin() || resource.data.status in ['published', 'scheduled'];
      allow write: if isAdmin();
    }
  }
}
```

Storage rules:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /records/{docId}/{fileName} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == 'YOUR_UID';
    }
  }
}
```

A read rule is not a filter. If the rule allows only published records, the app's public query must also ask only for published records, or Firestore rejects the whole query:

```js
const q = query(collection(db, 'records'), where('status', 'in', ['published', 'scheduled']));
const snap = await getDocs(q);
```

Keep copies of both rule files in the repository so the rules are versioned with the code. Paste them into **Firestore > Rules** and **Storage > Rules** in the console to publish them.

**Warning:** If two apps share one Firebase project, each set of rules covers the whole project. Publishing one app's rules file overwrites the other app's rules. Merge the `match` blocks by hand in the console instead.

### Import, export, and backups

Firestore has no undo. Build these into the app's admin screen:

- **Export:** download every record as a JSON file. Include the document ID so you can re-import into the same records.
- **Import new:** accept a JSON array by file drop or pasted text. Skip records whose stable ID already exists.
- **Batch edit:** accept a JSON array of partial records. Match by document ID, then stable ID. Log anything that matches more than one record instead of guessing.
- **Auto-export:** if no export has happened in several days, download one silently on load.

## Release workflow

1. Open the repository in **GitHub Desktop** and select **Fetch origin**, then **Pull origin**. Always pull before you change anything, so you don't overwrite changes made elsewhere.
2. Make changes to `index.html` and any other files.
3. Bump the version in all three locations: `APP_VERSION`, `version.json`, and `CACHE_VERSION`.
4. Add a row to the version history in `README.md` and update `CONTEXT.md`.
5. Test locally. A quick way is to run `python -m http.server` in the folder and open `http://localhost:8000`. Service workers need `http://localhost` or HTTPS; opening the file directly won't work.
6. Commit with a clear message, for example `v1.4 — paste-JSON import; fix scheduled records`.
7. Select **Push origin**. GitHub Pages redeploys within a minute or two.
8. If you changed security rules, paste them into the Firebase console.
9. Optional: zip the repository as `My-App-v1.4.zip` for an offline archive.

On phones, the installed app may need one or two reloads to pick up a new service worker.

## README and CONTEXT files

Keep two documentation files in every repository.

**`README.md`** is for people. Use this outline:

```
# App Name
One-line description.
**Live:** https://USERNAME.github.io/REPO/
## Features
## File Structure
## Update Workflow
## Version History
| Version | Changes |
|---------|---------|
| 1.4 | Paste-JSON import. Fix scheduled records. |
```

**`CONTEXT.md`** is for resuming work with an AI assistant. Paste it as the first message of a new chat and the assistant can pick up where you left off. Include:

- App name, repository URL, and live URL.
- Current version.
- Tech stack and Firebase services used.
- Data model: collections and fields.
- Every active feature, described completely.
- Key decisions and why you made them.
- Known issues and open to-do items.
- Conventions such as localStorage key prefixes and version bump locations.

## Conventions

- **localStorage keys:** prefix with an app abbreviation, such as `MYAPP_theme`, so apps on the same domain don't collide. All your GitHub Pages apps share one origin.
- **Feedback:** use one toast notification pattern for all confirmations, such as copied, saved, and exported.
- **Font scaling:** set a percentage on `document.documentElement.style.fontSize` and size everything else in `rem`.
- **Status over deletion:** prefer a `draft` or `archived` status to deleting records.

## Common pitfalls

| Problem | Cause | Fix |
|---------|-------|-----|
| Users stuck on an old version | `CACHE_VERSION` not bumped, or `index.html` served cache-first | Bump all three version locations; keep `index.html` network-first. |
| Sign-in popup fails on the live site | Domain not authorized | Add `USERNAME.github.io` under **Authentication > Settings > Authorized domains**. |
| Public page loads nothing | Query asks for records the rules don't allow | Make the query's `where` clause match the read rule. |
| Another app's data suddenly blocked | Rules file deployed over a shared project | Merge rules in the console, never deploy one app's file alone. |
| Push rejected in GitHub Desktop | Remote has newer commits | Pull origin, then push. |
| Service worker never registers | Script tag missing, or page opened as a local file | Add the register script; test over `localhost` or HTTPS. |
