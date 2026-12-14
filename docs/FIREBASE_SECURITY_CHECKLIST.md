# Firebase Client Configuration Security Checklist

KageDeck's \`firebase-applet-config.json\` contains browser client configuration. Firebase web API keys and project identifiers are not server-side secrets by themselves; they identify the project and must be protected with Firebase/Google Cloud controls.

## Required project-side checks

- [ ] Restrict the Firebase browser API key to the production and preview web referrers actually used by KageDeck (HTTP referrer restrictions). Remove unused origins.
- [ ] Restrict the key to only the APIs KageDeck needs. Review restrictions whenever Firebase services are added.
- [ ] In Firebase Authentication, enable only the sign-in providers KageDeck uses and add exact production and required preview domains to Authorized domains.
- [x] Add `localhost` to Firebase Authentication Authorized domains for local Drive testing at `http://localhost:4000` (verified in the Firebase console on 2026-12-14). Firebase's list takes the hostname, not the scheme or port.
- [ ] Review Firestore, Realtime Database, and Storage security rules (if enabled). Require authentication and least-privilege ownership checks for private data.
- [ ] Review Firebase App Check availability and enforce it where supported after validating the production rollout.
- [ ] Keep service-account JSON, Admin SDK credentials, OAuth client secrets, private signing keys, and server credentials out of the repository and browser bundle. Rotate immediately if exposed.
- [ ] Review OAuth consent-screen settings (currently limited to the repository owner / test user pending public verification) and authorized redirect/origin configuration for Google Drive sign-in.
- [x] For KageDeck's least-privilege Drive integration, declare `drive.file` instead of `drive.readonly` and use Google Picker for explicit per-file access.
- [x] Enable Google Picker API and Drive API, configure `VITE_GOOGLE_PICKER_API_KEY` in Vercel production, and verify Google Drive audio/video selection and playback (verified by repository owner).
- [ ] Confirm both `VITE_GOOGLE_PICKER_API_KEY` (restricted to **Google Picker API** + **Google Drive API**, app origins, and `https://docs.google.com/*`) and the Firebase browser key (restricted strictly to Firebase APIs + active KageDeck origins) remain tightly scoped by HTTP referrer. When local testing needs these keys, allow only `http://localhost:4000/*`; remove that referrer if local testing no longer needs it.
- [ ] Remove obsolete `drive.readonly` from OAuth Data Access only after confirming no other app in this project still needs it.
- [ ] Periodically review API-key usage, quotas, billing alerts, authorized domains, and Firebase project members.

## Repository-side guardrails

- [ ] Keep only public web-app configuration in \`firebase-applet-config.json\`.
- [ ] Do not add secrets to \`VITE_*\` variables: Vite exposes these values to browser code.
- [ ] Enable GitHub secret scanning and push protection where available.
- [ ] Re-check this list after changing Firebase products, OAuth scopes, domains, or deployment targets.

> This checklist documents actions that must be completed in Firebase / Google Cloud consoles. A code change cannot enforce project-side API-key restrictions or verify the current console state.
