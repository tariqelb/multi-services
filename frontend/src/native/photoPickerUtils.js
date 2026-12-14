// Which file fields the Android photo sheet (NativePhotoPicker) takes over.

const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".heic"];

/** True when a file field accepts images only (tested). */
export function acceptsImagesOnly(accept) {
    const parts = String(accept || "")
        .split(",")
        .map((part) => part.trim().toLowerCase())
        .filter(Boolean);
    return parts.length > 0 && parts.every((part) => part.startsWith("image/") || IMAGE_EXTENSIONS.includes(part));
}
