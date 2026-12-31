# Beamly

An Android photo editor that adds light, weather and atmosphere. It works offline. The Play Store version asks for no permissions; the version from GitHub uses the internet only to look for a newer release.

<p><img src="store/screenshot_2_light.png" width="200" alt="Sun rays in the light tool"> <img src="store/screenshot_3_rain.png" width="200" alt="Rain effect"> <img src="store/screenshot_4_fog.png" width="200" alt="Fog and stars together"></p>

## What it does

- 162 effects in 19 groups: beams, light leaks, rain, snow, fog, bokeh, water drops, stars, shadows and more
- Light volume: place a light in the photo, aim it, and let dark objects block it
- Up to 8 layers, each with strength, size, rotation, colour, blur, blend mode and an eraser
- 11 looks, 11 adjustments, crop, rotate, flip, undo and redo
- Behind person: effects can pass behind people, found on the phone itself without internet
- Edits are kept as you go (last 13), with favourites and your own presets
- Adjust: tone, curves, white balance, colour mixer, colour grading, detail, noise, dehaze, vignette and grain
- Film: stocks, prints, developing, halation, bloom, grain, damage, 70 frames with edge printing, your own films and LUT export
- Saves JPG, PNG or WebP at the size and quality you choose, up to 4096 pixels on the long side (8192 for panoramas and long screenshots)

## Get the app from GitHub

1. On your phone, open the [latest release](https://github.com/jemishmayani/Beamly/releases/latest).
2. Under **Assets**, tap `Beamly-(version).apk` and open it. Android asks you to allow the install.

Every new version is released automatically. To publish one, raise `versionName` in `app/build.gradle`, update `store/whats_new.md`, and push to `main`.

The app tells you on its home screen when a newer release is out. You can also tap **About > Check for updates**.

New test builds install straight over the old one. They share a public test key (`tools/test-app.keystore`), which is never used for the Play Store version.

To publish, follow [docs/PLAY_STORE.md](docs/PLAY_STORE.md).

## Build it on a computer

Open the folder in Android Studio and press Run, or run `./gradlew assembleDebug`. It needs JDK 17 and the Android 16 (API 36) SDK.

## Where things are

| Folder | Contents |
| --- | --- |
| `app/src/main/java` | The Android shell: photo picker, gallery saving, sharing, back button |
| `app/src/main/assets/www` | The editor: `app.js` (interface), `engine.js` and `shaders.js` (drawing), `fx/` (effects) |
| `tools` | Scripts that make the effects |
| `store` | Play Store icon, banner, screenshots and listing text |
| `docs` | Play Store guide and privacy policy |
| `tests` | `app.mjs` checks the editor in Chrome, `phone.mjs` uses the real app on a virtual phone. Both run on every branch except `main` |

To run the checks yourself, install Chrome, then `npm i --no-save playwright-core` and `node tests/app.mjs`.

To try the editor in a desktop browser, run `python3 -m http.server` inside `app/src/main/assets/www`.

## Rights

The Beamly code, effects and logo belong to the owner of this repository. No open-source licence is granted. The Unbounded, Barlow Condensed and Doto fonts use the SIL Open Font License; the licence texts are in `app/src/main/assets/www/fonts`.

## Camera and film names

The APK from GitHub shows real names, such as Hasselblad 6 × 6 or IMAX 15/70. The Play Store build shows Beamly's own plain names, and does not contain the real ones at all.

- In the app: About → Real camera and film names turns them off and on. Film → Frame → Edge printing changes the words on one photo.
- In the code: edit `app/src/debug/assets/www/js/brands.js`. Each line is a frame, its name, and what is printed on its edge. Delete the file to build without real names.

These names describe what a frame looks like. They are trademarks of their owners, who have no link to Beamly.
