# Android app

A small Android shell (Trusted Web Activity) that opens https://ironandflow.vercel.app full screen in the phone's browser engine.
Website updates reach the Android app without a new store release. Rebuild only when something in this folder changes.

## Build

Needs JDK 21 and the Android SDK (platform 37). Raise `versionCode` in `app/build.gradle` before every upload.

```bash
IRONFLOW_KEYSTORE=/path/upload-key.jks IRONFLOW_KEYSTORE_PASSWORD=... ./gradlew bundleRelease
```

The bundle lands in `app/build/outputs/bundle/release/`. The upload key is never committed.

## Hiding the browser bar

`public/.well-known/assetlinks.json` must list the SHA-256 fingerprint of the key that signed the installed app.
It has the upload key now. Google Play signs with its own key, so add that fingerprint too, from the app's signing page in Play Console.
