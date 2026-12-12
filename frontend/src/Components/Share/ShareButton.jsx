// src/Components/Share/ShareButton.jsx
//
// "Share" for any listing or profile. On a phone it opens the phone's own
// share sheet (WhatsApp, Messenger, Instagram, SMS...); on a computer (or if
// the sheet is not available) a small menu: WhatsApp, Facebook, Telegram,
// Copy link. The link is a share link (/s/<type>/<id>): WhatsApp and Facebook
// show its preview card (photo, title, price), see shareLinks.js.
//
//   <ShareButton type="restaurant" id={restaurant.id} title={restaurant.name} />
//   variant: "button" (default, outlined), "icon" (round icon), "contained"
//   label: button text (default "Share"); color: main colour of the service

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Snackbar, Tooltip } from "@mui/material";
import IosShareRoundedIcon from "@mui/icons-material/IosShareRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import FacebookRoundedIcon from "@mui/icons-material/FacebookRounded";
import TelegramIcon from "@mui/icons-material/Telegram";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";

import axiosInstance from "../../api/axiosInstance";
import { shareUrl } from "./shareLinks";

const isTouchDevice = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

const openWindow = (url) => window.open(url, "_blank", "noopener,noreferrer");

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        // Old browsers: a hidden text field.
        const field = document.createElement("textarea");
        field.value = text;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        const done = document.execCommand("copy");
        field.remove();
        return done;
    }
}

export default function ShareButton({ type, id, title = "", text = "", variant = "button", label, color, size = "medium", fullWidth = false, sx }) {
    const { t, i18n } = useTranslation();
    const [anchor, setAnchor] = useState(null);
    const [notice, setNotice] = useState("");

    if (!type || !id) return null;

    const url = shareUrl(type, id, i18n.resolvedLanguage || i18n.language);
    const message = [title, text].map((part) => String(part || "").trim()).filter(Boolean).join(" – ");
    const withLink = message ? `${message}\n${url}` : url;
    const buttonLabel = label || t("share.button", "Share");

    // Statistics (owner's page, admin): never blocks sharing.
    const count = (channel) => axiosInstance.post(`/s/${encodeURIComponent(type)}/${encodeURIComponent(id)}/share`, { channel }).catch(() => {});

    const handleClick = async (event) => {
        const target = event.currentTarget;
        // Phones: the system share sheet (all the apps of the phone).
        if (isTouchDevice() && typeof navigator.share === "function") {
            try {
                await navigator.share({ title: title || undefined, text: message || undefined, url });
                count("native");
                return;
            } catch (error) {
                if (error?.name === "AbortError") return; // closed by the user
            }
        }
        setAnchor(target);
    };

    const pick = async (channel) => {
        setAnchor(null);
        count(channel);
        if (channel === "whatsapp") openWindow(`https://wa.me/?text=${encodeURIComponent(withLink)}`);
        if (channel === "facebook") openWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`);
        if (channel === "telegram") openWindow(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(message)}`);
        if (channel === "copy") setNotice((await copyText(url)) ? t("share.copied", "Link copied") : t("share.copyFailed", "Could not copy the link"));
    };

    const colorSx = color
        ? variant === "contained"
            ? { bgcolor: color, "&:hover": { bgcolor: color, filter: "brightness(0.92)" } }
            : { color, borderColor: color, "&:hover": { borderColor: color, bgcolor: `${color}14` } }
        : {};

    const trigger =
        variant === "icon" ? (
            <Tooltip title={buttonLabel}>
                <IconButton onClick={handleClick} aria-label={buttonLabel} size={size} sx={{ border: 1, borderColor: "divider", bgcolor: "background.paper", ...colorSx, ...sx }}>
                    <IosShareRoundedIcon fontSize="small" />
                </IconButton>
            </Tooltip>
        ) : (
            <Button
                onClick={handleClick}
                variant={variant === "contained" ? "contained" : "outlined"}
                startIcon={<IosShareRoundedIcon />}
                size={size}
                fullWidth={fullWidth}
                sx={{ textTransform: "none", fontWeight: 600, borderRadius: 2, whiteSpace: "nowrap", ...colorSx, ...sx }}
            >
                {buttonLabel}
            </Button>
        );

    const items = [
        { id: "whatsapp", label: "WhatsApp", icon: <WhatsAppIcon sx={{ color: "#25D366" }} /> },
        { id: "facebook", label: "Facebook", icon: <FacebookRoundedIcon sx={{ color: "#1877F2" }} /> },
        { id: "telegram", label: "Telegram", icon: <TelegramIcon sx={{ color: "#229ED9" }} /> },
        { id: "copy", label: t("share.copy", "Copy link"), icon: <LinkRoundedIcon /> },
    ];

    return (
        <>
            {trigger}
            <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} slotProps={{ paper: { sx: { minWidth: 200, borderRadius: 2, mt: 0.5 } } }}>
                {items.map((item) => (
                    <MenuItem key={item.id} onClick={() => pick(item.id)}>
                        <ListItemIcon>{item.icon}</ListItemIcon>
                        <ListItemText>{item.label}</ListItemText>
                    </MenuItem>
                ))}
            </Menu>
            <Snackbar open={Boolean(notice)} autoHideDuration={2500} onClose={() => setNotice("")} message={notice} anchorOrigin={{ vertical: "bottom", horizontal: "center" }} />
        </>
    );
}
