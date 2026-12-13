// scripts/android-setup.mjs — run once after "npx cap add android"
// (and again after deleting the android/ folder): npm run android:setup
//
// Adds to android/app/src/main/AndroidManifest.xml what the app needs:
// - location: "Near me" on the maps (taxi, delivery man, restaurants...)
// - network state: the app knows when the connection is back
// - push notifications: permission (Android 13+), the small white
//   notification icon (assets/android-res -> res/drawable-*) and the default
//   channel / icon for Firebase
// - ring tones: the "requests" channel sound (assets/android-res/raw) and
//   MainActivity lets the app play a ring tone without a tap first
// - dark mode: Android must not darken the pages by itself (the app has its
//   own dark mode, Settings → Appearance); the theme still follows the phone
//   so "Automatic" knows when the phone is in dark mode
// The camera and background location are added by the next steps.
// Safe to run several times.

import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "android/app/src/main/AndroidManifest.xml");

if (!existsSync(manifestPath)) {
    console.error("android/ not found. First run: npm run build:android && npx cap add android");
    process.exit(1);
}

const PERMISSIONS = [
    "android.permission.INTERNET",
    "android.permission.ACCESS_NETWORK_STATE",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.POST_NOTIFICATIONS",
];
// Inside <application>: Firebase uses our icon and channel when the app is closed.
const APPLICATION_META = [
    '<meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_notify" />',
    '<meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="default" />',
];
const FEATURES = ['<uses-feature android:name="android.hardware.location.gps" android:required="false" />'];

let manifest = readFileSync(manifestPath, "utf8");
const added = [];

for (const permission of PERMISSIONS) {
    if (!manifest.includes(`"${permission}"`)) {
        manifest = manifest.replace("</manifest>", `    <uses-permission android:name="${permission}" />\n</manifest>`);
        added.push(permission);
    }
}
for (const feature of FEATURES) {
    if (!manifest.includes(feature)) {
        manifest = manifest.replace("</manifest>", `    ${feature}\n</manifest>`);
        added.push(feature);
    }
}

for (const meta of APPLICATION_META) {
    if (!manifest.includes(meta.match(/android:name="([^"]+)"/)[1])) {
        manifest = manifest.replace("</application>", `    ${meta}\n    </application>`);
        added.push(meta.match(/android:name="([^"]+)"/)[1]);
    }
}

writeFileSync(manifestPath, manifest);

// Notification icon (white, transparent background) in every density.
const resources = path.join(root, "assets/android-res");
if (existsSync(resources)) {
    cpSync(resources, path.join(root, "android/app/src/main/res"), { recursive: true });
    console.log("Notification icon and ring tone copied to android/app/src/main/res/ (drawable-*/ic_stat_notify.png, raw/ride_request.wav)");
}
console.log(added.length ? `AndroidManifest.xml updated:\n  ${added.join("\n  ")}` : "AndroidManifest.xml already up to date.");

// MainActivity: new requests ring at once (no tap needed first), and
// Android never darkens the pages itself (the app has its own dark mode).
function findFile(directory, name) {
    if (!existsSync(directory)) return null;
    for (const entry of readdirSync(directory)) {
        const full = path.join(directory, entry);
        if (statSync(full).isDirectory()) {
            const found = findFile(full, name);
            if (found) return found;
        } else if (entry === name) return full;
    }
    return null;
}

const MAIN_ACTIVITY = (packageLine) => `${packageLine}

import android.os.Build;
import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebSettings settings = getBridge().getWebView().getSettings();
        // Ring tones of new requests (taxi, delivery, transport) play without a tap first.
        settings.setMediaPlaybackRequiresUserGesture(false);
        // The app has its own dark mode (Settings -> Appearance): no automatic darkening.
        if (Build.VERSION.SDK_INT >= 33) {
            settings.setAlgorithmicDarkeningAllowed(false);
        } else if (Build.VERSION.SDK_INT >= 29) {
            settings.setForceDark(WebSettings.FORCE_DARK_OFF);
        }
    }
}
`;

const activityPath = findFile(path.join(root, "android/app/src/main/java"), "MainActivity.java");
if (activityPath) {
    const activity = readFileSync(activityPath, "utf8");
    const packageLine = activity.match(/^package [^;]+;/m)?.[0] || "";
    if (activity.includes("setAlgorithmicDarkeningAllowed")) {
        console.log("MainActivity.java already up to date.");
    } else if (/public class MainActivity extends BridgeActivity \{\s*\}/.test(activity) || activity.includes("Ring tones of new requests (taxi, delivery, transport) play without a tap first.")) {
        writeFileSync(activityPath, MAIN_ACTIVITY(packageLine));
        console.log("MainActivity.java updated (ring tones without a tap, no automatic darkening).");
    } else {
        console.log("MainActivity.java was changed by hand: see the README of round 88 for the lines to add.");
    }
}

// Theme: follows the phone (so the app knows when the phone is in dark
// mode), but Android may not darken the app by itself.
const stylesPath = path.join(root, "android/app/src/main/res/values/styles.xml");
if (existsSync(stylesPath)) {
    let styles = readFileSync(stylesPath, "utf8");
    const before = styles;
    styles = styles.replace('<style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">', '<style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">');
    if (!styles.includes("android:forceDarkAllowed")) {
        styles = styles.replace(/(<style name="AppTheme.NoActionBar"[^>]*>)/, '$1\n        <item name="android:forceDarkAllowed">false</item>');
    }
    if (styles !== before) {
        writeFileSync(stylesPath, styles);
        console.log("styles.xml updated (follows the phone, no automatic darkening).");
    } else {
        console.log("styles.xml already up to date.");
    }
}
