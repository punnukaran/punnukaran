# Punnukaran 24x7 — Native Android

A separate Android application built with Kotlin and Jetpack Compose. It contains no WebView and does not replace the existing Capacitor app.

## Identity
- Display name: Punnukaran 24x7
- Android application ID: `cv.punnukaran.app24x7`
- UI: Kotlin + Jetpack Compose
- Launcher icon: temporary; final app identity icon will be updated later.

## Existing Punnukaran services
- Reads the existing Punnukaran Supabase project (categories, published items, home slider settings).
- Preserves existing category and item IDs; Blood Bank category ID 204 is included.
- Public submissions are inserted as `pending` records for the existing admin approval workflow.
- Edit/delete requests and wrong-information reports are sent to the existing `messages` table.

## Push notifications
- Native Firebase Messaging service, Android notification channel, permission request, and Supabase `push-notifications` token registration are implemented.
- To activate FCM for this separate package, register an Android app with package ID `cv.punnukaran.app24x7` in the existing Firebase project and add its matching `google-services.json` at `native-android/app/google-services.json`.
- Do not copy the old app's root `google-services.json`: it belongs to package ID `cv.punnukaran.app`.
- The Google Services Gradle plugin is applied only when the matching file exists.

## Build
GitHub Actions workflow: `.github/workflows/native-android-build.yml`

The workflow builds a debug APK and uploads it as `punnukaran-24x7-native-debug`. The existing `main` and `android-app` branches remain separate and unchanged by this native app work.
