# Run Herdr Mobile Relay on an Android phone

[简体中文](zh/android.md)

The phone app is an installable progressive web app (PWA). Use USB to test the `web/` bundle from your checkout, or install the app from your own HTTPS site for everyday use. You can test the interface language before pairing a relay.

## Preview over USB

1. From the repository root, start the preview and leave the terminal open. If the same preview is already running, continue to the next step.

   ```sh
   PORT=4187 node frontend/scripts/browser-server.mjs web
   ```

2. Enable **Developer options → USB debugging** on the phone and connect it with a USB data cable. In a second terminal on the computer, run `adb devices` and accept the debugging prompt on the phone. Run `adb devices` again and check that the serial number is followed by `device`. The Android SDK Platform-Tools include `adb`. On macOS with Homebrew, you can install it with `brew install --cask android-platform-tools`.

3. Run the following command on the computer, then open `http://127.0.0.1:4187/` in **Chrome on the phone**. The rule forwards requests to port `4187` on the phone over USB to the preview server on the computer.

   ```sh
   adb reverse tcp:4187 tcp:4187
   ```

4. Open **Settings → App Language** and choose **简体中文**. Return to the home page and open **更多** to check the translated menu. Reload the page, confirm that **设置 → 应用语言** still shows **简体中文**, then select **English** to switch back.

When finished, press `Ctrl+C` in the preview terminal and run `adb reverse --remove tcp:4187` on the computer.

### Test local frontend changes

With the project's Bun and Node.js versions, run the following commands from the repository root to serve the freshly built `frontend/dist/`. Stop any preview already listening on port `4187` with `Ctrl+C` first. The phone URL and the USB forwarding rule stay the same.

```sh
bun install --frozen-lockfile --cwd frontend
bun run --cwd frontend build
PORT=4187 node frontend/scripts/browser-server.mjs frontend/dist
```

## Install on the home screen for use without USB

Deploy the contents of `web/` at the root of an HTTPS site you control, such as a Cloudflare Pages site. Open it in Android Chrome and choose **⋮ → Add to home screen → Install**. Some Chrome versions show **Install app** directly. Open the app from its home screen icon to set the language for that site. To connect to a live session on your computer, follow the [quick start](../QUICKSTART.md).

## Distribute an APK or Android App Bundle

This repository ships a web bundle. To distribute an APK or prepare an Android App Bundle (AAB) for Google Play, create a separate Trusted Web Activity (TWA) Android project for the deployed HTTPS site. Bubblewrap can generate the project from the site's Web App Manifest. After signing, associate the site's `/.well-known/assetlinks.json` with the Android package name and the signing certificate's SHA-256 fingerprint. When using Play App Signing, use the Play app signing certificate fingerprint for the production association. [Bubblewrap documentation](https://github.com/GoogleChromeLabs/bubblewrap)
