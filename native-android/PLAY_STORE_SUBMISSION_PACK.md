# PUNNUKARAN 24x7 — Google Play submission pack

Reviewed: 27 December 2026
Preparation branch: `play-store-preparation-2026-12-27`
Source app branch: `native-android`

## Verified app/build identity

| Field | Current verified value |
|---|---|
| App name | PUNNUKARAN 24x7 |
| Application ID | `cv.punnukaran.app24x7` |
| Namespace | `cv.punnukaran.app24x7` |
| Version code / name | `337` / `337` |
| Minimum Android | API 26 |
| Target / compile SDK | API 36 |
| CI build | GitHub Actions #413 — success |
| CI run | https://github.com/punnukaran/punnukaran/actions/runs/52077871473 |
| Candidate artifact | `punnukaran-24x7-play-candidate` |
| Firebase project | `punnukaran-65f12` |

Build #413 passed search unit tests, signed APK/AAB build and signature-verification steps, and Android 16 emulator smoke test. The actual downloaded Version 337 `app-release.aab` was independently inspected: SHA-256 signing certificate `57:BE:81:8A:42:F7:06:07:5B:83:62:AE:3A:42:60:A0:71:DA:B3:E0:87:6C:EB:1D:E9:81:81:32:AF:02:A2:88`, matching the previously inspected stable signing certificate. The final comparison against a Play Console registered upload certificate remains pending until an account exists.

Build #413's AAB certificate matches the stable fingerprint above. Preserve the stable keystore, applicationId, and upgrade identity. The registered Play Console upload certificate comparison must wait until the owner creates an account.

## Store listing draft

### App name
PUNNUKARAN 24x7

### Short description
നാട്ടിലെ സ്ഥാപനങ്ങൾ, സേവനങ്ങൾ, തൊഴിലാളികൾ, രക്തദാതാക്കൾ — ഒരിടത്ത്.

### Full description
PUNNUKARAN 24x7 — നിങ്ങളുടെ നാട്ടിലെ വിവരങ്ങൾ ഒരിടത്ത് കണ്ടെത്താൻ സഹായിക്കുന്ന പ്രാദേശിക ഡിജിറ്റൽ ഡയറക്ടറി.

**ആപ്പിലൂടെ കണ്ടെത്താം**
- സമീപപ്രദേശങ്ങളിലെ സ്ഥാപനങ്ങളും കടകളും
- വിവിധ സേവനങ്ങളും തൊഴിലാളികളും
- വ്യക്തിഗത പ്രൊഫഷണലുകളും പ്രാദേശിക സേവനദാതാക്കളും
- അടിയന്തര സേവന വിവരങ്ങൾ
- രക്തദാതാക്കളുടെ ഡയറക്ടറി

**എളുപ്പത്തിൽ ഉപയോഗിക്കാം**
- വിഭാഗങ്ങളും ഉപവിഭാഗങ്ങളും വഴി വിവരങ്ങൾ കണ്ടെത്തുക.
- മലയാളം, ഇംഗ്ലീഷ്, Manglish തുടങ്ങിയ രീതികളിൽ തിരയുക.
- ലഭ്യമെങ്കിൽ ഫോൺ, WhatsApp, മാപ്പ് ലിങ്കുകൾ ഉപയോഗിക്കുക.
- ആവശ്യമായ വിവരങ്ങൾ പങ്കുവെക്കുക.
- തെറ്റായ വിവരങ്ങൾ റിപ്പോർട്ട് ചെയ്യുകയോ തിരുത്തൽ/നീക്കം ചെയ്യൽ അഭ്യർത്ഥിക്കുകയോ ചെയ്യുക.

**വിവരങ്ങളുടെ പരിശോധന**
പുതിയ ഡയറക്ടറി വിവരങ്ങൾ അഡ്മിൻ പരിശോധിച്ച് അംഗീകരിച്ച ശേഷമാണ് പ്രസിദ്ധീകരിക്കുന്നത്. ഡയറക്ടറിയിലെ വിവരങ്ങൾ കാലാനുസൃതമായി മാറാം; ബന്ധപ്പെടുന്നതിന് മുമ്പ് വിവരങ്ങൾ ശരിയാണെന്ന് ഉറപ്പാക്കുക.

**രക്തദാതാക്കളുടെ വിവരങ്ങൾ**
രക്തദാതൃ ഡയറക്ടറിയിൽ പേര്, ഫോൺ നമ്പർ, സ്ഥലം, രക്തഗ്രൂപ്പ്, മറ്റ് ആവശ്യമായ വിവരങ്ങൾ എന്നിവ വ്യക്തിയുടെ സമ്മതത്തോടെ മാത്രമാണ് സമർപ്പിക്കേണ്ടത്. ഈ ഡയറക്ടറി അടിയന്തര മെഡിക്കൽ സേവനത്തിനോ പ്രൊഫഷണൽ മെഡിക്കൽ ഉപദേശത്തിനോ പകരമല്ല.

Privacy Policy: https://punnukaran.cv/privacy-policy.html  
Terms of Use: https://punnukaran.cv/terms.html  
Community Guidelines: https://punnukaran.cv/community-guidelines.html  
Support: punnukaran1@gmail.com  
Website: https://punnukaran.cv

## Declarations — owner must verify in Play Console

- **Ads:** source/dependency review did not identify an ad SDK in the inspected app. Confirm no ads are served via remote content before declaring “No”.
- **App access:** main public directory is accessible without login.
- **Target audience:** policy says app is not directed to children; choose audience truthfully.
- **Content rating:** complete IARC questionnaire based on actual public listings, user submissions, contact details and donor content; do not guess the final rating.
- **Category suggestion:** Lifestyle (owner to confirm).
- **Support contact:** punnukaran1@gmail.com.
- **Website:** https://punnukaran.cv.

## Data Safety — owner review required

Potential data handled:
- Name and phone number.
- Manually provided locality/place and country; app does not request device location permission.
- Blood group and recent-donation status in voluntary donor listings.
- User-generated directory content and reports/edit/removal requests.
- Category/search/item-view interaction events.
- FCM registration token and locally generated visitor identifier.

Supabase hosts directory data, submissions, settings and push-device registrations. Firebase Cloud Messaging delivers notifications. Room stores cached data and pending offline submissions locally.

Confirm current SDK behavior, Google collection/sharing definitions, service-provider processing, encryption in transit, retention/deletion, and public visibility before completing the form.

## UGC policy gap — production blocker

The reviewed Android code provides:
- In-app report flows.
- Edit and removal requests.
- Local content-item blocking.
- Local contact-number blocking.

The reviewed implementation does **not** establish authenticated contributor identity or server-side contributor blocking. Local hiding of a listing/contact must not be described as verified compliance with Google's user/content blocking requirements. Confirm the policy interpretation and implement effective blocking/report moderation as needed before production release. Keep a documented process for timely report review.

## Store assets — current preparation state

- Generated assets available for owner review in this ChatGPT working session: `punnukaran-play-icon-512.png` (512 × 512) and `punnukaran-play-feature-graphic-1024x500.png` (1024 × 500). They use the current launcher artwork and the existing Native Android navy/gold/white palette. These are drafts pending owner approval; they have not been uploaded to Play Console.
- Actual-device screenshots in supported Play listing sizes have not yet been captured. Capture from a physical Android device; do not fabricate UI screenshots.

Capture screenshots from the real running app; do not fabricate UI screenshots. Add approved final assets to the release package only after review.

## External checks and account-owner actions

- After a Play Console account is created, compare the registered upload certificate with the verified #413 AAB fingerprint.
- Confirm installed app certificate matches the existing stable signing identity before upgrade.
- Test on a physical Android phone via Play internal testing: first launch, navigation, search, Blood Bank filters, consent/submission, report/edit/remove, block controls, offline queue, FCM, and in-app updates.
- Confirm all policy pages load over public HTTPS and support contact is monitored.
- Complete Play Console store listing, graphics/screenshots, App access, Ads, target audience, content rating, Data Safety, category, contact and release declarations.
- Complete any testing requirement displayed for the developer account and submit for review.

**Release decision:** Build #413 (Version 337) is a successful CI/emulator candidate, not a confirmed production-ready Play Store release. Production upload is blocked until the items above are completed and verified.
