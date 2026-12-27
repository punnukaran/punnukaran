# PUNNUKARAN 24x7 — Google Play release checklist

Last reviewed: 27 December 2026
Preparation branch: `play-store-preparation-2026-12-27`
Release candidate reviewed: GitHub Actions #413 — https://github.com/punnukaran/punnukaran/actions/runs/52077871473

## Verified repository/build state

- Native Kotlin + Jetpack Compose Android app.
- Application ID / namespace: `cv.punnukaran.app24x7` (preserve for upgrades).
- Current branch: `native-android`; preparation changes are isolated on this branch.
- Version code / name: `337` / `337`.
- Minimum SDK: 26; target / compile SDK: 36.
- Build #413 succeeded: signed debug APK, signed release APK and Google Play AAB produced; signature verification passed; search unit tests passed; Android 16 emulator smoke test passed.
- CI artifact: `punnukaran-24x7-play-candidate` (AAB 9.31 MB; artifact expires 10 January 2027).
- Stable signing is sourced from the existing GitHub Actions keystore secrets. Never rotate the key or change applicationId for this release.
- No custom splash screen is configured; app opens directly into its home screen.
- Play in-app update integration exists. It must be tested after installation from a Play testing track.

## Policy pages

- Privacy: https://punnukaran.cv/privacy-policy.html
- Terms: https://punnukaran.cv/terms.html
- Community guidelines: https://punnukaran.cv/community-guidelines.html
- Support: punnukaran1@gmail.com

The Android app links to the policy pages. Recheck public HTTPS availability and ensure the support mailbox is monitored before submission.

## Google Play blockers — not yet complete

- [ ] **Store listing artwork approval/screenshots:** a 512×512 PNG listing icon and 1024×500 PNG feature graphic have now been generated using the existing launcher artwork and Native Android navy/gold/white palette. Owner must approve the visual assets before use. Genuine screenshots from the running app on a physical device remain outstanding; do not fabricate screenshots.
- [ ] **UGC blocking policy:** the app has report, edit/removal request, local content-item blocking, and local contact-number blocking. There is no authenticated contributor identity or server-side contributor block in the reviewed code. Do not claim this fully satisfies Google Play's user/content blocking requirements until the policy fit is confirmed and the required effective blocking behavior is implemented.
- [x] **Build #413 upload certificate:** downloaded and inspected the actual `app-release.aab`; its SHA-256 certificate is `57:BE:81:8A:42:F7:06:07:5B:83:62:AE:3A:42:60:A0:71:DA:B3:E0:87:6C:EB:1D:E9:81:81:32:AF:02:A2:88`, matching the previously inspected stable signing certificate.
- [ ] **Play Console certificate match:** once a Play Console account exists and the app is registered, compare this fingerprint with the upload certificate registered there. That external comparison cannot be done yet.
- [ ] **Installed-app upgrade:** verify the installed app's signing certificate matches the stable signing key before any upgrade. Never use uninstall/reinstall as a test; preserve package identity and signing.
- [ ] **Physical-device test:** install from a Play internal-testing track and test first launch, category/subcategory/detail navigation, search (Malayalam/English/Manglish), Blood Bank filters, new listing and donor consent, reports, edit/removal requests, local content/contact blocks, offline queue and recovery, notifications, and in-app update flow.
- [ ] **FCM delivery:** verify actual push delivery on a physical Android device. Firebase configuration/build success alone is not proof.
- [ ] **Policy/legal review:** confirm policy URLs, actual data retention/deletion, public visibility, consent wording, and moderator response process.
- [ ] **Play Console declarations:** owner must complete App access, Ads, target audience, content rating, Data safety, category, store listing, contact details, testing declarations and release declarations in the developer account.
- **Developer account status (27 Dec 2026):** owner confirms there is currently no personal Google Play Developer account. Personal-account closed testing is therefore not an active task now. Do not create an account or start a tester period as part of this preparation. When the owner later chooses an account type, re-check the testing requirements that apply to that exact account before production access.

## Data Safety — working inventory, not a submitted declaration

Potential data types found in app/backend documentation and source:
- Personal information: names and phone numbers submitted with directory entries, donor entries, reports, and edit/removal requests.
- Location: manually supplied locality/place and country; AndroidManifest does not request device location permission.
- Health information: blood group and recent-donation status in voluntary blood-donor listings.
- User-generated content: directory text and submissions, reports, corrections, and removal requests.
- App interactions: category/search/item-view event data.
- Device/other identifiers: Firebase Cloud Messaging token and locally generated visitor identifier.

Infrastructure:
- Supabase stores directory records, submissions, settings, and push-device registrations.
- Firebase Cloud Messaging delivers notifications.
- Room caches directory data and queued submissions on device.

Before declaring Data Safety, verify Google definitions for collection/sharing and service-provider processing, SDK behavior, encryption in transit, retention/deletion, and public display. Do not declare “no data collected” or “no data shared” without evidence.

## Supabase security follow-up

- Leaked-password protection was previously observed disabled in Supabase Auth; verify and enable it in the dashboard.
- `pg_net` remains in the public schema; do not move it without dependency review.
- Do not add broad RLS policies to clear advisories.
- Review unused indexes against production query statistics before removal.

## Play policy references

- Target API requirements: https://support.google.com/googleplay/android-developer/answer/11926878
- Android App Bundles: https://support.google.com/googleplay/android-developer/answer/9844279
- User-generated content policy: https://support.google.com/googleplay/android-developer/answer/9876937
- In-app updates: https://developer.android.com/guide/playcore/in-app-updates/kotlin-java

**Status:** build candidate passed CI/emulator checks, but the app is **not yet verified as ready for Play Store submission**. Do not upload to production until all blockers above are closed.
