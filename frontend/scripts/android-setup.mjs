// scripts/android-setup.mjs — run once after "npx cap add android"
// (and again after deleting the android/ folder): npm run android:setup
//
// Adds to android/app/src/main/AndroidManifest.xml what the app needs:
// - location: "Near me" on the maps (taxi, delivery man, restaurants...)
// - network state: the app knows when the connection is back
// The camera, background location and push notifications are added by the
// next steps. Safe to run several times.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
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

writeFileSync(manifestPath, manifest);
console.log(added.length ? `AndroidManifest.xml updated:\n  ${added.join("\n  ")}` : "AndroidManifest.xml already up to date.");
