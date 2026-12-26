# Punnukaran 24x7 — Native Android

This is the sole Punnukaran mobile app going forward. The app UI is implemented natively with Kotlin and Jetpack Compose. It does not embed the website or use Android WebView.

## Identity
- Display name: Punnukaran 24x7
- Android application ID: `cv.punnukaran.app24x7`
- UI: Kotlin + Jetpack Compose
- Navigation and screens: native Android / Compose
- Launcher icon: temporary; final app identity icon will be updated later.

## Existing Punnukaran services
- Reads the existing Punnukaran Supabase project (categories, published items, home slider settings).
- Preserves existing category and item IDs; Blood Bank category ID 204 is included.
- Public submissions are inserted as `pending` records for the existing admin approval workflow.
- Edit/delete requests and wrong-information reports are sent to the existing `messages` table.
- Supabase remains the shared cloud data service; it does not make the Android UI a website or WebView.

## Native implementation check
The Android app source was checked for `WebView`, `WebViewClient`, `WebChromeClient`, `loadUrl()`, JavaScript bridges, and Capacitor/Cordova references. No matches were found in the inspected Kotlin, XML, or Gradle files. External links (for example, WhatsApp) may open in the user's chosen Android app through Android intents.

## Push notifications
- Native Firebase Messaging service, Android notification channel, permission request, and Supabase `push-notifications` token registration are implemented.
- The repository currently contains `native-android/app/google-services.json` for Firebase project `punnukaran-65f12`; it includes the Android client package ID `cv.punnukaran.app24x7`.
- The old root-level `google-services.json` belongs to package ID `cv.punnukaran.app` and must not replace the native app configuration.
- The Google Services Gradle plugin is applied when the app-level configuration file exists. Real-device FCM delivery still needs testing.

## Build
GitHub Actions workflow: `.github/workflows/native-android-build.yml`

The workflow runs the search unit tests, builds the signed debug APK plus the stable-key-signed release APK and Google Play Android App Bundle (AAB), verifies signatures, checks the native source for embedded WebView references, and uploads the release candidate and debug APK as separate artifacts. The release candidate uses the same stable signing configuration and increments `versionCode` for each release.

## Google Play readiness
- Target SDK is Android 16 / API 36.
- Privacy policy: `https://punnukaran.cv/privacy-policy.html`.
- Terms: `https://punnukaran.cv/terms.html`.
- Community guidelines: `https://punnukaran.cv/community-guidelines.html`.
- Play in-app updates are integrated; they can only be exercised after installation from a Google Play testing or production track.
- A successful CI build is not a substitute for physical-device testing, Play Console Data safety declarations, store listing setup, or Google Play review.

The legacy app is not the target for future mobile app development; keep work on the `native-android` branch.
