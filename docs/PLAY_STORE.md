# Putting Beamly on the Play Store

## Before you start

- **Name:** "Beamly" has existing US trademark filings, one of which covers mobile apps. Get a trademark attorney's advice first.
- **App ID:** `io.github.jemishmayani.beamly` becomes permanent after the first upload. To change it, edit `applicationId` in `app/build.gradle` now.
- **Test on a real phone** using the test app from GitHub Actions.

## 1. Make your signing key (once)

You need a computer with Java. Run:

```
keytool -genkeypair -v -keystore beamly-upload.jks -alias beamly -keyalg RSA -keysize 4096 -validity 10000
```

Keep the file and its password somewhere safe. Never upload the file to GitHub.

## 2. Give GitHub the key privately

Turn the key into text:

- Mac: `base64 -i beamly-upload.jks -o key.txt`
- Linux: `base64 -w0 beamly-upload.jks > key.txt`
- Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("beamly-upload.jks")) > key.txt`

In the repository, open **Settings > Secrets and variables > Actions** and add:

| Name | Value |
| --- | --- |
| `BEAMLY_KEYSTORE_BASE64` | everything in `key.txt` |
| `BEAMLY_KEYSTORE_PASSWORD` | your key file password |
| `BEAMLY_KEY_ALIAS` | `beamly` |
| `BEAMLY_KEY_PASSWORD` | the same password, unless you set another |

Delete `key.txt`. Run **Build Beamly** again and download **Beamly-play-store**. The `.aab` file inside is what Google Play needs.

## 3. Publish the privacy policy

Google Play asks for a web link. Put your contact email in `docs/privacy.html`, then host the page. With a public repository, use **Settings > Pages**, branch `main`, folder `/docs`. The link will end in `/privacy.html`.

## 4. Fill in Play Console

Create the app and use the text in `store/listing.md` with the images in `store/`.

- **Data safety:** no data collected, no data shared. The Play Store version has no internet permission. The update checker is only in the GitHub version (`app/src/debug`), because Google Play doesn't allow apps to update themselves.
- **Ads:** no. **App access:** everything is available without an account.
- **Content rating:** answer the questionnaire as a photo editing utility.
- **Target audience:** choosing only 13 and over avoids the extra rules for children's apps.

The screenshots use drawn sample pictures. Replace them with your own photos before launch.

## 5. Test, then release

Personal developer accounts created after 13 November 2023 must run a closed test with at least 12 testers for 14 days in a row before they can apply for production.
https://support.google.com/googleplay/android-developer/answer/14151465

## Updating later

Change `versionName` in `app/build.gradle`. GitHub sets the version code from its build number. New apps and updates must currently target Android 16 (API 36), which this project does.
