// src/Apps/Delivery/Components/SavedAddresses.jsx
//
// Saved addresses of the client (home, work, a shop...) in the request form:
//   <SavedAddressChips>   one tap fills a place; the cross deletes the address
//   <SaveAddressButton>   saves the place just filled (label + a short name)
// The list is loaded once by the page (useSavedAddresses.js).

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import WorkRoundedIcon from "@mui/icons-material/WorkRounded";
import StorefrontRoundedIcon from "@mui/icons-material/StorefrontRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import BookmarkAddOutlinedIcon from "@mui/icons-material/BookmarkAddOutlined";

import { ChoiceChips } from "../../../Components/ui/FormKit";
import { ADDRESS_LABELS } from "../courierFormat";

const ICONS = { home: HomeRoundedIcon, work: WorkRoundedIcon, shop: StorefrontRoundedIcon, other: PlaceRoundedIcon };

const labelText = (t, label) =>
    t(`deliveryApp.addresses.labels.${label}`, { home: "Home", work: "Work", shop: "Shop", other: "Other" }[label] || "Other");

const addressTitle = (t, item) => item.name || labelText(t, item.label);

/** Saved addresses as chips: a tap fills the place. */
export function SavedAddressChips({ addresses, onPick, onDelete }) {
    const { t } = useTranslation();
    if (!addresses.length) return null;

    return (
        <Box sx={{ mb: 1.5 }}>
            <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 600, display: "block", mb: 0.75 }}>
                {t("deliveryApp.addresses.pick", "My addresses")}
            </Typography>
            <Stack direction="row" useFlexGap sx={{ gap: 0.75, flexWrap: "wrap" }}>
                {addresses.map((item) => {
                    const Icon = ICONS[item.label] || PlaceRoundedIcon;
                    return (
                        <Chip
                            key={item.id}
                            icon={<Icon sx={{ fontSize: 18 }} />}
                            label={`${addressTitle(t, item)} · ${item.address || item.city}`}
                            onClick={() => onPick(item)}
                            onDelete={onDelete ? () => onDelete(item) : undefined}
                            variant="outlined"
                            sx={{ maxWidth: "100%", fontWeight: 600 }}
                        />
                    );
                })}
            </Stack>
        </Box>
    );
}

/** "Save this address": shown once the place has a city and an address or a pin. */
export function SaveAddressButton({ place, onSave, full }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [label, setLabel] = useState("home");
    const [name, setName] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const ready = place.city && (place.address || place.lat != null);
    if (!ready) return null;

    const save = async () => {
        try {
            setBusy(true);
            setError("");
            await onSave({ ...place, label, name });
            setOpen(false);
            setName("");
        } catch (saveError) {
            setError(saveError.response?.data?.message || t("deliveryApp.addresses.failed", "Unable to save the address."));
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Button
                size="small"
                startIcon={<BookmarkAddOutlinedIcon />}
                onClick={() => setOpen(true)}
                disabled={full}
                sx={{ mt: 1, fontWeight: 600 }}
            >
                {full ? t("deliveryApp.addresses.full", "10 addresses saved: delete one to add another") : t("deliveryApp.addresses.save", "Save this address")}
            </Button>

            <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle sx={{ fontWeight: 800 }}>{t("deliveryApp.addresses.saveTitle", "Save this address")}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                        {[place.address, place.city].filter(Boolean).join(", ")}
                    </Typography>
                    <ChoiceChips options={ADDRESS_LABELS.map((value) => ({ value, label: labelText(t, value) }))} value={label} onChange={setLabel} />
                    <TextField
                        fullWidth
                        size="small"
                        sx={{ mt: 2 }}
                        label={t("deliveryApp.addresses.name", "Name (optional)")}
                        placeholder={t("deliveryApp.addresses.nameHint", "e.g. Mum's house, The shop")}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        slotProps={{ htmlInput: { maxLength: 40 } }}
                    />
                    <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
                        {t("deliveryApp.addresses.private", "Only you see your addresses. The person's name and phone are saved too.")}
                    </Typography>
                    {error && <Typography variant="body2" color="error" sx={{ mt: 1 }}>{error}</Typography>}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpen(false)}>{t("deliveryApp.actions.cancel", "Cancel")}</Button>
                    <Button variant="contained" onClick={save} disabled={busy}>{t("deliveryApp.addresses.saveButton", "Save")}</Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
