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
// - background location: foreground service permissions and the texts of
//   its permanent notification (strings.xml)
// - camera: storage permissions for old Android versions (photo sheet)
// - app links: links to the website open the app (host from VITE_SITE_URL
//   in .env.android); the website must serve .well-known/assetlinks.json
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
    // Background location (online taxi driver, ride in progress, available delivery man)
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_LOCATION",
];
// Inside <application>: Firebase uses our icon and channel when the app is closed.
const APPLICATION_META = [
    '<meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_notify" />',
    '<meta-data android:name="com.google.firebase.messaging.default_notification_channel_id" android:value="default" />',
];
// Camera plugin: storage, only on the old Android versions that need it.
const LIMITED_PERMISSIONS = [
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />',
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
for (const line of LIMITED_PERMISSIONS) {
    const name = line.match(/android:name="([^"]+)"/)[1];
    if (!manifest.includes(`"${name}"`)) {
        manifest = manifest.replace("</manifest>", `    ${line}\n</manifest>`);
        added.push(name);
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

// Background location: name of the notification channel, and our small
// white icon for the permanent "MultiServices is using your location" notification.
const stringsPath = path.join(root, "android/app/src/main/res/values/strings.xml");
if (existsSync(stringsPath)) {
    let strings = readFileSync(stringsPath, "utf8");
    const STRINGS = {
        capacitor_background_geolocation_notification_channel_name: "Location sharing",
        capacitor_background_geolocation_notification_icon: "drawable/ic_stat_notify",
        capacitor_background_geolocation_notification_color: "#2563EB",
    };
    const before = strings;
    for (const [name, value] of Object.entries(STRINGS)) {
        if (!strings.includes(`name="${name}"`)) strings = strings.replace("</resources>", `    <string name="${name}">${value}</string>\n</resources>`);
    }
    if (strings !== before) {
        writeFileSync(stringsPath, strings);
        console.log("strings.xml updated (location sharing notification).");
    }
}

// App links: https://<website>/... opens the app when it is installed.
function siteHost() {
    for (const file of [".env.android", ".env.android.local"]) {
        const envPath = path.join(root, file);
        if (!existsSync(envPath)) continue;
        const match = readFileSync(envPath, "utf8").match(/^VITE_SITE_URL\s*=\s*"?([^"\n]+)"?/m);
        if (match) {
            try {
                return new URL(match[1].trim()).hostname;
            } catch {
                /* not a URL */
            }
        }
    }
    return "multi-services-frontend.vercel.app";
}
{
    const host = siteHost();
    let current = readFileSync(manifestPath, "utf8");
    if (!current.includes(`android:host="${host}"`)) {
        const filter = `
            <!-- App links: links to the website open the app (assetlinks.json on the website) -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="${host}" />
            </intent-filter>
`;
        // Inside the main activity, after its launcher intent-filter.
        current = current.replace(/(<category android:name="android.intent.category.LAUNCHER" \/>\s*<\/intent-filter>)/, `$1\n${filter}`);
        writeFileSync(manifestPath, current);
        console.log(`AndroidManifest.xml: links to https://${host} open the app.`);
    }
}
