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

// MainActivity: new requests ring at once, even before the first tap.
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

const activityPath = findFile(path.join(root, "android/app/src/main/java"), "MainActivity.java");
if (activityPath) {
    const activity = readFileSync(activityPath, "utf8");
    if (activity.includes("setMediaPlaybackRequiresUserGesture")) {
        console.log("MainActivity.java already up to date.");
    } else if (/public class MainActivity extends BridgeActivity \{\s*\}/.test(activity)) {
        const packageLine = activity.match(/^package [^;]+;/m)?.[0] || "";
        writeFileSync(
            activityPath,
            `${packageLine}

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Ring tones of new requests (taxi, delivery, transport) play without a tap first.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        }
    }
}
`,
        );
        console.log("MainActivity.java updated (ring tones without a tap).");
    } else {
        console.log("MainActivity.java was changed by hand: add setMediaPlaybackRequiresUserGesture(false) yourself (see README).");
    }
}
