// src/Apps/DailyWorker/Materials/WantedOfferPanel.jsx
// Sidebar of a wanted ad for owners of the material: send an offer (price,
// condition, one of my listings), see its answer and, accepted, the poster's
// number.

import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Divider, FormControlLabel, InputAdornment, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";

import axiosInstance from "../../../api/axiosInstance";
import { ChoiceChips } from "../../../Components/ui/FormKit";
import { SidebarCard } from "../../../Components/ui/DetailsKit";
import ContactButtons from "../Components/ContactButtons";
import { REQUEST_COLORS, budgetText, conditionLabel, langOf, offerPriceText, offerStatusLabel, unitLabel, wantedKindLabel } from "./materialFormat";
import { trackWorkerContact } from "../statsTracking";

function Wants({ wanted }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    return (
        <Box>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {wantedKindLabel(t, wanted.kind)}
                {wanted.quantity > 1 ? ` · ${t("workersApp.materials.request.items", "{{count}} item(s)", { count: wanted.quantity })}` : ""}
            </Typography>
            <Typography sx={{ fontWeight: 800, fontSize: "1.35rem", color: "tintText.0F766E", lineHeight: 1.25 }}>{budgetText(t, wanted, lang)}</Typography>
        </Box>
    );
}

export default function WantedOfferPanel({ wanted, role, myListings = [], onChanged }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const mine = wanted.myOffer;
    const open = wanted.status === "open" && !wanted.expired;
    const kinds = wanted.kind === "either" ? ["buy", "rent"] : [wanted.kind];

    const [editing, setEditing] = useState(!mine || ["declined", "cancelled"].includes(mine.status));
    const [form, setForm] = useState(() => ({
        kind: mine?.kind || kinds[0],
        price: mine?.price ? String(mine.price) : "",
        priceUnit: mine?.priceUnit || (kinds[0] === "rent" ? "day" : "total"),
        condition: mine?.condition || "",
        delivery: Boolean(mine?.delivery),
        message: mine?.message || "",
        materialId: mine?.materialId || "",
    }));
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState("");

    const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    const setKind = (kind) => setForm((current) => ({ ...current, kind, priceUnit: kind === "rent" ? "day" : "total" }));
    const units = form.kind === "rent" ? ["hour", "day", "week", "month"] : ["total", "each"];
    const unitText = (unit) =>
        unit === "total" ? t("workersApp.materials.offer.forAll", "for everything") : unit === "each" ? t("workersApp.materials.offer.forEach", "for each one") : t("workersApp.materials.offer.per", "per {{unit}}", { unit: unitLabel(t, unit) });

    const send = async () => {
        setBusy(true);
        setErrors({});
        setProblem("");
        try {
            const { data } = await axiosInstance.post(`/workers/materials/wanted/${wanted.id}/offers`, { ...form, materialId: form.materialId || null });
            setEditing(false);
            onChanged?.(data.message);
        } catch (error) {
            const response = error.response?.data || {};
            setErrors(response.errors || {});
            setProblem(response.message || t("workersApp.materials.offer.error", "Unable to send your offer."));
        } finally {
            setBusy(false);
        }
    };
    const cancel = async () => {
        setBusy(true);
        try {
            await axiosInstance.patch(`/workers/materials/wanted/${wanted.id}/offers/${mine.id}`, { action: "cancel" });
            onChanged?.(t("workersApp.materials.offer.cancelledNotice", "Your offer is cancelled."));
        } catch (error) {
            setProblem(error.response?.data?.message || t("workersApp.materials.offer.error", "Unable to send your offer."));
        } finally {
            setBusy(false);
        }
    };

    if (role === "visitor") {
        return (
            <SidebarCard>
                <Wants wanted={wanted} />
                <Divider sx={{ my: 2 }} />
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                    {t("workersApp.materials.offer.signInHint", "You have it? Sign in to send an offer. The poster's number is shared when he accepts.")}
                </Typography>
                <Button fullWidth variant="contained" startIcon={<LoginRoundedIcon />} component={RouterLink} to="/login">
                    {t("workersApp.materials.offer.signIn", "Sign in to send an offer")}
                </Button>
            </SidebarCard>
        );
    }

    return (
        <SidebarCard>
            <Wants wanted={wanted} />
            <Divider sx={{ my: 2 }} />

            {mine && !editing && (
                <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                        <Typography sx={{ fontWeight: 800 }}>{t("workersApp.materials.offer.yours", "Your offer")}</Typography>
                        <Chip size="small" color={REQUEST_COLORS[mine.status]} label={offerStatusLabel(t, mine.status)} sx={{ fontWeight: 700 }} />
                    </Stack>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {offerPriceText(t, mine, lang)} · {conditionLabel(t, mine.condition)}
                    </Typography>
                    {mine.message && (
                        <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "pre-line" }}>
                            “{mine.message}”
                        </Typography>
                    )}
                    {mine.status === "pending" && (
                        <>
                            <Alert severity="info" icon={<LockOutlinedIcon />}>
                                {t("workersApp.materials.offer.pendingHint", "The poster is notified. When he accepts, you get his number here.")}
                            </Alert>
                            <Stack direction="row" spacing={1}>
                                <Button variant="outlined" onClick={() => setEditing(true)} disabled={busy || !open}>
                                    {t("workersApp.materials.request.change", "Change")}
                                </Button>
                                <Button color="error" onClick={cancel} disabled={busy}>
                                    {t("workersApp.materials.offer.cancel", "Cancel my offer")}
                                </Button>
                            </Stack>
                        </>
                    )}
                    {mine.status === "accepted" && (
                        <>
                            <Alert severity="success">{t("workersApp.materials.offer.acceptedHint", "Accepted! Call the poster to agree on the day and the payment.")}</Alert>
                            <ContactButtons contact={wanted.poster?.contact} onContact={(channel) => trackWorkerContact("wanted", wanted.id, channel)} />
                            <Button color="error" size="small" onClick={cancel} disabled={busy} sx={{ alignSelf: "flex-start" }}>
                                {t("workersApp.materials.offer.cancel", "Cancel my offer")}
                            </Button>
                        </>
                    )}
                </Stack>
            )}

            {editing &&
                (!open ? (
                    <Alert severity="warning">{t("workersApp.materials.offer.closed", "This ad no longer accepts offers.")}</Alert>
                ) : (
                    <Stack spacing={2}>
                        {mine?.status === "declined" && <Alert severity="warning">{t("workersApp.materials.offer.declinedHint", "Your last offer was declined. You can send a new one.")}</Alert>}
                        <Typography sx={{ fontWeight: 800 }}>{t("workersApp.materials.offer.title", "You have it? Send an offer")}</Typography>
                        {kinds.length > 1 && (
                            <ChoiceChips
                                size="small"
                                value={form.kind}
                                onChange={setKind}
                                options={[
                                    { value: "buy", label: t("workersApp.materials.offer.sell", "I sell it") },
                                    { value: "rent", label: t("workersApp.materials.offer.rentOut", "I rent it out") },
                                ]}
                            />
                        )}
                        <Stack direction="row" spacing={1}>
                            <TextField
                                type="number"
                                size="small"
                                label={t("workersApp.materials.offer.price", "Your price")}
                                value={form.price}
                                onChange={(event) => set("price", event.target.value)}
                                error={Boolean(errors.price)}
                                helperText={errors.price}
                                slotProps={{ input: { endAdornment: <InputAdornment position="end">MAD</InputAdornment> }, htmlInput: { min: 0 } }}
                                sx={{ flex: 1 }}
                            />
                            <TextField select size="small" label={t("workersApp.materials.offer.unit", "Price")} value={form.priceUnit} onChange={(event) => set("priceUnit", event.target.value)} sx={{ width: 150 }}>
                                {units.map((unit) => (
                                    <MenuItem key={unit} value={unit}>
                                        {unitText(unit)}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Stack>
                        <Box>
                            <Typography variant="caption" sx={{ color: errors.condition ? "error.main" : "text.secondary", display: "block", mb: 0.75 }}>
                                {errors.condition || t("workersApp.materials.form.condition", "Condition")}
                            </Typography>
                            <ChoiceChips size="small" value={form.condition} onChange={(value) => set("condition", value)} options={["new", "likeNew", "good", "fair", "forParts"].map((value) => ({ value, label: conditionLabel(t, value) }))} />
                        </Box>
                        {myListings.length > 0 && (
                            <TextField
                                select
                                size="small"
                                label={t("workersApp.materials.offer.listing", "Link one of my listings (optional)")}
                                value={form.materialId}
                                onChange={(event) => set("materialId", event.target.value)}
                                error={Boolean(errors.materialId)}
                                helperText={errors.materialId}
                            >
                                <MenuItem value="">{t("workersApp.materials.offer.noListing", "No listing")}</MenuItem>
                                {myListings.map((listing) => (
                                    <MenuItem key={listing.id} value={listing.id}>
                                        {listing.title}
                                    </MenuItem>
                                ))}
                            </TextField>
                        )}
                        <FormControlLabel control={<Switch checked={form.delivery} onChange={(event) => set("delivery", event.target.checked)} />} label={t("workersApp.materials.offer.canDeliver", "I can deliver")} />
                        <TextField
                            multiline
                            minRows={2}
                            size="small"
                            label={t("workersApp.materials.request.message", "Message (optional)")}
                            placeholder={t("workersApp.materials.offer.messagePlaceholder", "e.g. Available from tomorrow, used twice.")}
                            value={form.message}
                            onChange={(event) => set("message", event.target.value)}
                            error={Boolean(errors.message)}
                            helperText={errors.message}
                            slotProps={{ htmlInput: { maxLength: 600 } }}
                        />
                        {problem && (
                            <Alert
                                severity="error"
                                action={
                                    /verify/i.test(problem) ? (
                                        <Button color="inherit" size="small" component={RouterLink} to="/setting">
                                            {t("workersApp.form.openSettings", "Settings")}
                                        </Button>
                                    ) : null
                                }
                            >
                                {problem}
                            </Alert>
                        )}
                        <Stack direction="row" spacing={1}>
                            <Button fullWidth variant="contained" startIcon={<SendRoundedIcon />} onClick={send} disabled={busy}>
                                {mine?.status === "pending" ? t("workersApp.materials.offer.update", "Update my offer") : t("workersApp.materials.offer.send", "Send my offer")}
                            </Button>
                            {mine?.status === "pending" && (
                                <Button onClick={() => setEditing(false)} disabled={busy}>
                                    {t("workersApp.form.cancel", "Cancel")}
                                </Button>
                            )}
                        </Stack>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {t("workersApp.materials.offer.privacy", "Your number is shared with the poster only if he accepts.")}
                        </Typography>
                    </Stack>
                ))}
        </SidebarCard>
    );
}
