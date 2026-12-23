# Building the Android APK

The app uses the same Vite production output as the website. The Java host in `android/app/src/main` serves assets from the APK at a private WebView origin, handles Back, and saves user-requested 1536px PNG exports through MediaStore. It requests no permissions. The app ID is `com.lacquerfan.studio`.

## Development

Install Node 24 (or 22.18+), JDK 21, Android SDK Platform 36, and Build Tools 35.0.0. If you already use the SDK command-line tools, run `sdkmanager "platforms;android-36" "build-tools;35.0.0"`. Set `ANDROID_HOME` to the SDK root. Set `JAVA_HOME` to the JDK or put its tools on `PATH`.

From the project root run:

```sh
npm ci
npm test
npm run apk
```

The build uses `aapt2`, `javac`, `D8`, `jar`, `zipalign`, and `apksigner` directly. It verifies the web asset paths, APK signature, and alignment, and writes a development APK and SHA-256 file to `output/`. The development signing key is local and disposable. Use a separate test device or profile if the release build is already installed since the two signing keys differ.

## Releases

Before each update, change the package version in `package.json` and `package-lock.json`, and increase `VERSION_CODE` in `scripts/apk.mjs`. Always reuse the original release key for updates. Never publish the keystore or password.

On Windows, run `.\scripts\release-apk.ps1` from PowerShell to rebuild the web app and sign with the existing key. Only for the very first release of a new app, pass `-CreateKey`. The script stores `release.p12` and a Windows user-protected password in `$HOME\.android\lacquer-fan`. The DPAPI file depends on the original Windows profile. Back up both the keystore and its password securely, with the password in a separate password manager, before migrating systems.

On other platforms, provide `LACQUER_KEYSTORE` and `LACQUER_KEY_PASSWORD` through a secure environment for a keystore containing the alias `lacquer-fan`. Use the same password for the private key and the store. Run `npm run apk -- --release`. Only distribute the verified, signed `Lacquer-Fan-<version>.apk` and its `.sha256` file.

## Device checks

- Launch offline. Confirm the basin renders crisp marbling immediately with zero network errors.
- Test dropper, stylus, comb, vortex, and wave gestures with touch. Switch between `中文` and `EN`, then rotate the device and verify the pattern and language persist.
- Open the craft notes popover and press Back; confirm it closes the popover before navigating steps. Advance from Step 1 to Step 2 and Step 3; confirm Back steps cleanly from Step 3 (pre-dip) to Step 2 and Step 1, and backgrounds the app from Step 1 or a completed fan.
- Dip a fan in Step 3 and tap **Save PNG**. Open the saved 1536×1536 PNG in **Pictures / Lacquer Fan**.
- On a finished fan, tap **Use as Icon** and confirm the system pinned-shortcut prompt; verify your marbled fan appears as a Home Screen icon that launches the studio.
- Verify the downloaded APK against its SHA-256 file before installing an update.
