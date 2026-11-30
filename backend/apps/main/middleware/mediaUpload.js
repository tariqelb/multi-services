// backend/apps/main/middleware/mediaUpload.js
//
// Uploads of photos, a voice note and a PDF to Cloudinary, shared by every
// service (first used by the daily worker job requests).
//
//   const media = createMediaUpload({ folder: "multi-services/worker-jobs" });
//   router.post("/", media.middleware, handler);
//   const files = await media.uploadAll(req.files);   // { photos: [...], audio, document }
//   await media.deleteAll(files);
//
// Only these kinds are accepted, checked by type, extension AND the first
// bytes of the file (a renamed .exe is refused):
//   photos    JPG, PNG, WEBP             up to 4, 5 MB each
//   audio     WEBM, OGG, MP3, M4A, WAV   1 file, 8 MB, MAX_AUDIO_SECONDS long
//   document  PDF                        1 file, 5 MB

import multer from "multer";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { Readable } from "node:stream";

import cloudinary from "../../../config/cloudinary.js";

export const MAX_AUDIO_SECONDS = 120;

const KINDS = {
    photos: {
        maxCount: 4,
        maxSize: 5 * 1024 * 1024,
        // Cloudinary resource type
        resourceType: "image",
        types: {
            "image/jpeg": [".jpg", ".jpeg"],
            "image/png": [".png"],
            "image/webp": [".webp"],
        },
    },
    audio: {
        maxCount: 1,
        maxSize: 8 * 1024 * 1024,
        // Cloudinary keeps audio as "video" resources (it gives the duration).
        resourceType: "video",
        types: {
            "audio/webm": [".webm"],
            "video/webm": [".webm"],
            "audio/ogg": [".ogg", ".oga", ".opus"],
            "audio/mpeg": [".mp3"],
            "audio/mp3": [".mp3"],
            "audio/mp4": [".m4a", ".mp4"],
            "audio/x-m4a": [".m4a"],
            "audio/aac": [".aac", ".m4a"],
            "audio/wav": [".wav"],
            "audio/x-wav": [".wav"],
            "audio/wave": [".wav"],
        },
    },
    document: {
        maxCount: 1,
        maxSize: 5 * 1024 * 1024,
        // "raw": delivered as a file (PDF delivery as "image" is often blocked).
        resourceType: "raw",
        types: { "application/pdf": [".pdf"] },
    },
};

const startsWith = (buffer, bytes, offset = 0) => bytes.every((byte, index) => buffer[offset + index] === byte);
const ascii = (buffer, text, offset = 0) => startsWith(buffer, [...text].map((char) => char.charCodeAt(0)), offset);

/** Does the content of the file match its kind? (first bytes) */
export function looksLike(kind, buffer) {
    if (!buffer || buffer.length < 12) return false;
    if (kind === "photos") {
        return (
            startsWith(buffer, [0xff, 0xd8, 0xff]) || // JPEG
            startsWith(buffer, [0x89, 0x50, 0x4e, 0x47]) || // PNG
            (ascii(buffer, "RIFF") && ascii(buffer, "WEBP", 8)) // WEBP
        );
    }
    if (kind === "audio") {
        return (
            startsWith(buffer, [0x1a, 0x45, 0xdf, 0xa3]) || // WEBM / Matroska
            ascii(buffer, "OggS") || // OGG / Opus
            ascii(buffer, "ID3") || // MP3 with tags
            (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) || // MP3 / AAC frame
            ascii(buffer, "ftyp", 4) || // M4A / MP4
            (ascii(buffer, "RIFF") && ascii(buffer, "WAVE", 8)) // WAV
        );
    }
    if (kind === "document") return ascii(buffer, "%PDF");
    return false;
}

const cleanName = (name = "") =>
    String(name)
        .replace(/[^\p{L}\p{N}._ -]/gu, "")
        .trim()
        .slice(0, 80);

export function createMediaUpload({ folder, kinds = KINDS }) {
    const fields = Object.entries(kinds).map(([name, kind]) => ({ name, maxCount: kind.maxCount }));
    const biggest = Math.max(...Object.values(kinds).map((kind) => kind.maxSize));

    const upload = multer({
        storage: multer.memoryStorage(),
        limits: { files: fields.reduce((total, field) => total + field.maxCount, 0), fileSize: biggest },
        fileFilter: (req, file, cb) => {
            const kind = kinds[file.fieldname];
            const extension = path.extname(file.originalname).toLowerCase();
            if (kind?.types[file.mimetype]?.includes(extension)) return cb(null, true);
            const error = new Error(
                file.fieldname === "audio"
                    ? "The voice note must be WEBM, OGG, MP3, M4A or WAV."
                    : file.fieldname === "document"
                      ? "Only PDF files can be attached."
                      : "Only JPG, PNG, and WEBP images are allowed."
            );
            error.field = file.fieldname;
            cb(error);
        },
    });

    /** Size and content checks after multer (each kind has its own limit). Throws with .field */
    function check(files = {}) {
        for (const [name, list] of Object.entries(files)) {
            const kind = kinds[name];
            for (const file of list || []) {
                if (file.size > kind.maxSize) {
                    const error = new Error(`Each file can be up to ${Math.round(kind.maxSize / 1024 / 1024)} MB.`);
                    error.field = name;
                    throw error;
                }
                if (!looksLike(name, file.buffer)) {
                    const error = new Error("This file is not what its name says.");
                    error.field = name;
                    throw error;
                }
            }
        }
    }

    const uploadOne = (name, file) =>
        new Promise((resolve, reject) => {
            const kind = kinds[name];
            const options = { folder, public_id: randomUUID(), resource_type: kind.resourceType };
            if (name === "document") options.public_id = `${options.public_id}.pdf`;
            const stream = cloudinary.uploader.upload_stream(options, (error, result) =>
                error
                    ? reject(error)
                    : resolve({
                          filename: result.public_id,
                          path: result.secure_url,
                          resourceType: kind.resourceType,
                          name: cleanName(file.originalname),
                          size: file.size,
                          duration: result.duration ? Math.round(result.duration) : null,
                      })
            );
            Readable.from(file.buffer).pipe(stream);
        });

    async function deleteFiles(list = []) {
        const results = await Promise.allSettled(
            list.filter(Boolean).map(async (file) => {
                if (!file.filename) return;
                const result = await cloudinary.uploader.destroy(file.filename, { resource_type: file.resourceType || "image" });
                if (result.result === "error") throw new Error(`Cloudinary could not delete ${file.filename}`);
            })
        );
        results.forEach((result) => {
            if (result.status === "rejected") console.error("[Cloudinary] Media deletion failed:", result.reason?.message);
        });
    }

    const flatten = (media = {}) => [...(media.photos || []), media.audio, media.document].filter(Boolean);
    const deleteAll = (media) => deleteFiles(flatten(media));

    /** Upload everything; if one fails, the ones already uploaded are removed. */
    async function uploadAll(files = {}) {
        const media = { photos: [], audio: null, document: null };
        try {
            for (const file of files.photos || []) media.photos.push(await uploadOne("photos", file));
            if (files.audio?.[0]) media.audio = await uploadOne("audio", files.audio[0]);
            if (files.document?.[0]) media.document = await uploadOne("document", files.document[0]);
            if (media.audio?.duration && media.audio.duration > MAX_AUDIO_SECONDS + 5) {
                const error = new Error(`The voice note can be up to ${MAX_AUDIO_SECONDS / 60} minutes.`);
                error.field = "audio";
                throw error;
            }
            return media;
        } catch (error) {
            await deleteAll(media);
            throw error;
        }
    }

    /** Express middleware: multer + checks; errors become 400 { errors: { field } }. */
    const middleware = (req, res, next) =>
        upload.fields(fields)(req, res, (error) => {
            if (!error) {
                try {
                    check(req.files || {});
                    return next();
                } catch (checkError) {
                    error = checkError;
                }
            }
            const field = error.field || (error.code === "LIMIT_FILE_SIZE" ? "files" : "files");
            const message =
                error.code === "LIMIT_FILE_SIZE"
                    ? "A file is too big (photos and PDF: 5 MB, voice note: 8 MB)."
                    : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
                      ? "Too many files: up to 4 photos, 1 voice note and 1 PDF."
                      : error.message;
            return res.status(400).json({ success: false, message, errors: { [field]: message } });
        });

    return { middleware, uploadAll, deleteAll, deleteFiles, kinds };
}
