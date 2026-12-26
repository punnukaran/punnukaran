# PUNNUKARAN 24x7 — Google Play release checklist

Last reviewed: 26 December 2026

## Implemented in the repository

- Native Kotlin + Jetpack Compose app; application ID remains `cv.punnukaran.app24x7`.
- Target SDK 36 (Android 16), meeting the current new-app/update target API requirement.
- Release APK and Android App Bundle (AAB) are configured to use the existing stable signing keystore restored by GitHub Actions.
- CI runs search unit tests, builds Debug APK + Release APK + Release AAB, verifies signatures, and checks Android app source for embedded WebView references.
- Privacy policy, terms, and community guidelines are published as static website pages and linked from the app:
  - https://punnukaran.cv/privacy-policy.html
  - https://punnukaran.cv/terms.html
  - https://punnukaran.cv/community-guidelines.html
- New public directory submissions remain pending until admin approval.
- Listing detail screen includes report-wrong-information, edit-request, and removal-request workflows; report reasons include spam, inappropriate content/behaviour, and privacy violations.
- Users can block/unblock a listing contact locally on their device; blocked contact numbers are not uploaded.
- Policy caveat: the app has no user accounts or in-app 1:1 messaging; contact blocking is local to the device. Confirm whether Google Play classifies the public directory as UGC requiring server-side user blocking. If so, add a server-side block/identity workflow before production submission.
- Blood donor submission includes explicit consent for publishing name, location, phone, blood group, country, and recent-donation status.
- Play in-app update integration is added. It is only testable when the app is installed from a Google Play testing/production track and an eligible update is available.
- No custom splash page is added.

## Must be verified before uploading

- [ ] Wait for the latest GitHub Actions run to complete successfully and download the `punnukaran-24x7-play-candidate` artifact.
- [ ] Confirm the release AAB is signed with the intended upload key. Compare its certificate SHA-256 fingerprint with the registered Play Console upload certificate.
- [ ] Confirm that the installed app's signing certificate matches the stable key before attempting an in-place upgrade. Do not uninstall the existing app as a test.
- [ ] Install from a Play internal-testing track on a real Android phone; test first launch, category/subcategory navigation, search, Blood Bank filters, submissions, report/edit/remove requests, offline queue, notifications, and in-app update flow.
- [ ] Confirm FCM delivery on a real device. The Firebase configuration contains the `cv.punnukaran.app24x7` client, but code/build success alone does not prove notification delivery.
- [ ] Verify all three policy URLs load publicly over HTTPS and the privacy contact email is monitored.
- [ ] Complete Play Console App access, Ads, Target audience, Content rating, Data safety, privacy policy, app category, store listing, screenshots, app icon, contact details, and release declarations.
- [ ] Complete the Play Console testing requirement shown for the developer account before production rollout.

## Data Safety declaration — review against the live app before submission

Potential data types handled by the app:
- Personal information: submitted name and phone number.
- Location: manually entered/selected locality and country; the app does not request device location permission.
- Health: blood group and recent blood-donation status when a person voluntarily submits a donor listing.
- User-generated content: directory listing details and messages/reports.
- Device or other identifiers: Firebase Cloud Messaging registration token for push notifications.

Processing/service providers:
- Supabase hosts directory records, submissions, settings, and storage.
- Firebase Cloud Messaging delivers push notifications.
- The app caches directory data and pending submissions locally for offline use.

Before declaring Data safety, confirm the current SDK behavior, actual retention/deletion handling, whether each data type is collected or shared under Google's definitions, and whether data is encrypted in transit. Do not state that data is never shared: Supabase and Firebase are service providers used by the app.

## Supabase security items still open

- Leaked-password protection is disabled in Supabase Auth. Enable it in the Supabase Dashboard's Auth password/security settings.
- `pg_net` remains installed in the `public` schema. Do not move it without checking the existing trigger and webhook dependencies.
- Tables with RLS enabled and no policies are currently inaccessible through normal client roles; do not add broad public policies just to clear an advisory.
- Unused-index suggestions should be evaluated with production query statistics before removing any index.

## Current policy reference

Google Play requires new apps and app updates to target API 36 or higher from 31 August 2026. New apps are required to publish using Android App Bundles (AAB). See:
- https://support.google.com/googleplay/android-developer/answer/11926878
- https://support.google.com/googleplay/android-developer/answer/9844279
- https://developer.android.com/guide/playcore/in-app-updates/kotlin-java
