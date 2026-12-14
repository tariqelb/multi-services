// src/native/NativePhotoPicker.jsx
//
// Android app only. Every photo field of the site (property, vehicle, spare
// part, profile picture, restaurant, portfolio...) is an <input type="file"
// accept="image/...">. In the app, tapping one opens this sheet instead:
//   - Take a photo     (camera)
//   - Choose from gallery (several at once when the field accepts several)
//   - Other files      (the normal Android file chooser)
// Photos come back already resized (max 1600 px) and compressed (JPEG 80 %),
// so uploads are fast on mobile data. They are put in the same <input> and a
// "change" event is fired: the forms work as on the website, nothing to
// change in them. Fields that also accept PDF or other files are left alone.

import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Snackbar, Typography } from "@mui/material";
import PhotoCameraRoundedIcon from "@mui/icons-material/PhotoCameraRounded";
import PhotoLibraryRoundedIcon from "@mui/icons-material/PhotoLibraryRounded";
import FolderOpenRoundedIcon from "@mui/icons-material/FolderOpenRounded";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { useTranslation } from "react-i18next";

import { isNativeApp } from "./platform";
import { acceptsImagesOnly } from "./photoPickerUtils";

const PHOTO_OPTIONS = { quality: 80, width: 1600, height: 1600, correctOrientation: true };
const GALLERY_LIMIT = 10;

const isCancel = (error) => /cancel/i.test(String(error?.message || error || ""));

async function toFile(webPath, format, index) {
    const blob = await (await fetch(webPath)).blob();
    const extension = format === "png" ? "png" : format === "webp" ? "webp" : "jpg";
    const type = blob.type && blob.type.startsWith("image/") ? blob.type : `image/${extension === "jpg" ? "jpeg" : extension}`;
    return new File([blob], `photo-${Date.now()}-${index + 1}.${extension}`, { type, lastModified: Date.now() });
}

/** Puts the files in the <input> and tells React (onChange) about them. */
function fillInput(input, files) {
    const transfer = new DataTransfer();
    files.forEach((file) => transfer.items.add(file));
    input.files = transfer.files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
}

export default function NativePhotoPicker() {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [multiple, setMultiple] = useState(false);
    const [error, setError] = useState("");
    const target = useRef(null); // the <input> that was tapped
    const bypass = useRef(false); // "Other files": let Android's chooser open

    useEffect(() => {
        if (!isNativeApp()) return undefined;
        const onClick = (event) => {
            const input = event.target;
            if (!(input instanceof HTMLInputElement) || input.type !== "file" || input.disabled) return;
            if (!acceptsImagesOnly(input.getAttribute("accept"))) return;
            if (bypass.current) {
                bypass.current = false;
                return;
            }
            event.preventDefault();
            target.current = input;
            setMultiple(Boolean(input.multiple));
            setOpen(true);
        };
        document.addEventListener("click", onClick, true);
        return () => document.removeEventListener("click", onClick, true);
    }, []);

    const choose = useCallback(
        async (source) => {
            setOpen(false);
            const input = target.current;
            if (!input) return;
            if (source === "files") {
                bypass.current = true;
                input.click();
                return;
            }
            try {
                let files = [];
                if (source === "gallery" && input.multiple) {
                    const { photos } = await Camera.pickImages({ ...PHOTO_OPTIONS, limit: GALLERY_LIMIT });
                    files = await Promise.all(photos.map((photo, index) => toFile(photo.webPath, photo.format, index)));
                } else {
                    const photo = await Camera.getPhoto({
                        ...PHOTO_OPTIONS,
                        resultType: CameraResultType.Uri,
                        source: source === "camera" ? CameraSource.Camera : CameraSource.Photos,
                        saveToGallery: false,
                    });
                    files = [await toFile(photo.webPath, photo.format, 0)];
                }
                if (files.length) fillInput(input, files);
            } catch (pickError) {
                if (isCancel(pickError)) return;
                setError(
                    /denied|permission/i.test(String(pickError?.message || ""))
                        ? t("photoPicker.denied", "The camera or the photos are refused for MultiServices. Allow them in the phone's Settings → Apps → MultiServices → Permissions.")
                        : t("photoPicker.failed", "Unable to get the photo. Try again.")
                );
            }
        },
        [t]
    );

    if (!isNativeApp()) return null;

    return (
        <>
            <Drawer
                anchor="bottom"
                open={open}
                onClose={() => setOpen(false)}
                slotProps={{ paper: { sx: { borderTopLeftRadius: 20, borderTopRightRadius: 20, pb: "max(12px, env(safe-area-inset-bottom))" } } }}
            >
                <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: "divider", mx: "auto", mt: 1.25 }} />
                <Typography sx={{ fontWeight: 800, px: 2.5, pt: 1.5, pb: 0.5 }}>{t("photoPicker.title", "Add a photo")}</Typography>
                <List>
                    <ListItemButton onClick={() => choose("camera")} sx={{ py: 1.5 }}>
                        <ListItemIcon><PhotoCameraRoundedIcon color="primary" /></ListItemIcon>
                        <ListItemText primary={t("photoPicker.camera", "Take a photo")} />
                    </ListItemButton>
                    <ListItemButton onClick={() => choose("gallery")} sx={{ py: 1.5 }}>
                        <ListItemIcon><PhotoLibraryRoundedIcon color="primary" /></ListItemIcon>
                        <ListItemText
                            primary={t("photoPicker.gallery", "Choose from gallery")}
                            secondary={multiple ? t("photoPicker.galleryMany", "You can select several photos (up to {{count}}).", { count: GALLERY_LIMIT }) : null}
                        />
                    </ListItemButton>
                    <ListItemButton onClick={() => choose("files")} sx={{ py: 1.5 }}>
                        <ListItemIcon><FolderOpenRoundedIcon /></ListItemIcon>
                        <ListItemText primary={t("photoPicker.files", "Other files")} />
                    </ListItemButton>
                </List>
            </Drawer>
            <Snackbar open={Boolean(error)} autoHideDuration={6000} onClose={() => setError("")} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
                <Alert severity="warning" onClose={() => setError("")} sx={{ width: "100%" }}>
                    {error}
                </Alert>
            </Snackbar>
        </>
    );
}
