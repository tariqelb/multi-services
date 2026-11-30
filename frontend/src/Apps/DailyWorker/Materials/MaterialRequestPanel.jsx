// src/Apps/DailyWorker/Materials/MaterialRequestPanel.jsx
// Sidebar of a listing for buyers: send a buy / rent request, see its answer,
// and (accepted) the seller's contact and the address.

import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Button, Chip, Divider, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";

import axiosInstance from "../../../api/axiosInstance";
import { ChoiceChips } from "../../../Components/ui/FormKit";
import { MapLinkButton, SidebarCard } from "../../../Components/ui/DetailsKit";
import ContactButtons from "../Components/ContactButtons";
import { REQUEST_COLORS, estimate, langOf, money, requestStatusLabel, requestSummary, unitsPlural } from "./materialFormat";
import MaterialPrices from "./MaterialPrices";
import { trackWorkerContact } from "../statsTracking";

const today = () => new Date().toISOString().slice(0, 10);

export default function MaterialRequestPanel({ material, role, onChanged }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const mine = material.myRequest;
    const canBuy = material.forSale.enabled;
    const canRent = material.forRent.enabled;
    const hasDelivery = material.delivery.mode !== "pickup";
    const open = material.status === "available";

    const [editing, setEditing] = useState(!mine || ["declined", "cancelled"].includes(mine.status));
    const [form, setForm] = useState(() => ({
        kind: mine?.kind || (canBuy ? "buy" : "rent"),
        quantity: String(mine?.quantity || 1),
        startDate: mine?.startDate ? String(mine.startDate).slice(0, 10) : today(),
        duration: String(mine?.duration || material.forRent.minDuration || 1),
        delivery: Boolean(mine?.delivery),
        message: mine?.message || "",
    }));
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState("");

    const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));
    const total = estimate(material, form);

    const send = async () => {
        setBusy(true);
        setErrors({});
        setProblem("");
        try {
            const { data } = await axiosInstance.post(`/workers/materials/${material.id}/requests`, form);
            setEditing(false);
            onChanged?.(data.request, data.message);
        } catch (error) {
            const response = error.response?.data || {};
            setErrors(response.errors || {});
            setProblem(response.message || t("workersApp.materials.request.error", "Unable to send your request."));
        } finally {
            setBusy(false);
        }
    };

    const cancel = async () => {
        setBusy(true);
        try {
            await axiosInstance.patch(`/workers/materials/${material.id}/requests/${mine.id}`, { action: "cancel" });
            onChanged?.({ ...mine, status: "cancelled" }, t("workersApp.materials.request.cancelledNotice", "Your request is cancelled."));
            setEditing(true);
        } catch (error) {
            setProblem(error.response?.data?.message || t("workersApp.materials.request.error", "Unable to send your request."));
        } finally {
            setBusy(false);
        }
    };

    // Visitor: prices and sign in.
    if (role === "visitor") {
        return (
            <SidebarCard>
                <MaterialPrices material={material} />
                <Divider sx={{ my: 2 }} />
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                    {t("workersApp.materials.request.signInHint", "Sign in to send a request. The seller's number is shared when he accepts.")}
                </Typography>
                <Button fullWidth variant="contained" startIcon={<LoginRoundedIcon />} component={RouterLink} to="/login">
                    {t("workersApp.materials.request.signIn", "Sign in to request")}
                </Button>
            </SidebarCard>
        );
    }

    return (
        <SidebarCard>
            <MaterialPrices material={material} />
            <Divider sx={{ my: 2 }} />

            {mine && !editing && (
                <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                        <Typography sx={{ fontWeight: 800 }}>{t("workersApp.materials.request.yours", "Your request")}</Typography>
                        <Chip size="small" color={REQUEST_COLORS[mine.status]} label={requestStatusLabel(t, mine.status)} sx={{ fontWeight: 700 }} />
                    </Stack>
                    <Typography variant="body2">{requestSummary(t, mine, material, lang)}</Typography>
                    {mine.total ? (
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {t("workersApp.materials.request.total", "Estimated total: {{amount}}", { amount: money(mine.total, lang) })}
                        </Typography>
                    ) : null}
                    {mine.message && (
                        <Typography variant="body2" sx={{ color: "text.secondary", whiteSpace: "pre-line" }}>
                            “{mine.message}”
                        </Typography>
                    )}

                    {mine.status === "pending" && (
                        <>
                            <Alert severity="info" icon={<LockOutlinedIcon />}>
                                {t("workersApp.materials.request.pendingHint", "The seller is notified. When he accepts, you get his number and the address here.")}
                            </Alert>
                            <Stack direction="row" spacing={1}>
                                <Button variant="outlined" onClick={() => setEditing(true)} disabled={busy || !open}>
                                    {t("workersApp.materials.request.change", "Change")}
                                </Button>
                                <Button color="error" onClick={cancel} disabled={busy}>
                                    {t("workersApp.materials.request.cancel", "Cancel the request")}
                                </Button>
                            </Stack>
                        </>
                    )}

                    {mine.status === "accepted" && (
                        <>
                            <Alert severity="success">{t("workersApp.materials.request.acceptedHint", "Accepted! Contact the seller to agree on the day and the payment.")}</Alert>
                            <ContactButtons contact={material.seller?.contact} onContact={(channel) => trackWorkerContact("material", material.id, channel)} />
                            {material.address && (
                                <Typography variant="body2">
                                    <strong>{t("workersApp.jobs.details.address", "Address")}:</strong> {material.address}
                                </Typography>
                            )}
                            {material.mapLink && <MapLinkButton href={material.mapLink} label={t("workersApp.details.openMap", "Open in Google Maps")} />}
                            <Button color="error" size="small" onClick={cancel} disabled={busy} sx={{ alignSelf: "flex-start" }}>
                                {t("workersApp.materials.request.cancel", "Cancel the request")}
                            </Button>
                        </>
                    )}
                </Stack>
            )}

            {editing &&
                (!open ? (
                    <Alert severity="warning">
                        {material.status === "reserved"
                            ? t("workersApp.materials.request.reserved", "This material is reserved for now. Come back later.")
                            : t("workersApp.materials.request.unavailable", "This material is no longer available.")}
                    </Alert>
                ) : (
                    <Stack spacing={2}>
                        {mine && ["declined", "cancelled"].includes(mine.status) && (
                            <Alert severity={mine.status === "declined" ? "warning" : "info"}>
                                {mine.status === "declined"
                                    ? t("workersApp.materials.request.declinedHint", "The seller declined your last request. You can send a new one.")
                                    : t("workersApp.materials.request.cancelledHint", "You cancelled your request. You can send a new one.")}
                            </Alert>
                        )}
                        <Typography sx={{ fontWeight: 800 }}>{t("workersApp.materials.request.title", "Interested?")}</Typography>
                        {canBuy && canRent && (
                            <ChoiceChips
                                size="small"
                                value={form.kind}
                                onChange={(value) => set("kind", value)}
                                options={[
                                    { value: "buy", label: t("workersApp.materials.request.buy", "Buy") },
                                    { value: "rent", label: t("workersApp.materials.request.rent", "Rent") },
                                ]}
                            />
                        )}
                        {material.quantity > 1 && material.priceFor !== "lot" && (
                            <TextField
                                type="number"
                                size="small"
                                label={t("workersApp.materials.request.quantity", "How many? (up to {{count}})", { count: material.quantity })}
                                value={form.quantity}
                                onChange={(event) => set("quantity", event.target.value)}
                                error={Boolean(errors.quantity)}
                                helperText={errors.quantity}
                                slotProps={{ htmlInput: { min: 1, max: material.quantity } }}
                            />
                        )}
                        {form.kind === "rent" && (
                            <Stack direction="row" spacing={1}>
                                <TextField
                                    type="date"
                                    size="small"
                                    label={t("workersApp.materials.request.startDate", "From")}
                                    value={form.startDate}
                                    onChange={(event) => set("startDate", event.target.value)}
                                    error={Boolean(errors.startDate)}
                                    helperText={errors.startDate}
                                    slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today() } }}
                                    sx={{ flex: 1 }}
                                />
                                <TextField
                                    type="number"
                                    size="small"
                                    label={t("workersApp.materials.request.duration", "Number of {{units}}", { units: unitsPlural(t, material.forRent.unit) })}
                                    value={form.duration}
                                    onChange={(event) => set("duration", event.target.value)}
                                    error={Boolean(errors.duration)}
                                    helperText={errors.duration || (material.forRent.minDuration > 1 ? t("workersApp.materials.request.minimum", "Minimum {{count}}", { count: material.forRent.minDuration }) : "")}
                                    slotProps={{ htmlInput: { min: material.forRent.minDuration || 1, max: 365 } }}
                                    sx={{ width: 130 }}
                                />
                            </Stack>
                        )}
                        {hasDelivery && (
                            <FormControlLabel control={<Switch checked={form.delivery} onChange={(event) => set("delivery", event.target.checked)} />} label={t("workersApp.materials.request.wantDelivery", "I want delivery")} />
                        )}
                        <TextField
                            multiline
                            minRows={2}
                            size="small"
                            label={t("workersApp.materials.request.message", "Message (optional)")}
                            placeholder={t("workersApp.materials.request.messagePlaceholder", "e.g. Is it still available on Saturday?")}
                            value={form.message}
                            onChange={(event) => set("message", event.target.value)}
                            error={Boolean(errors.message)}
                            helperText={errors.message}
                            slotProps={{ htmlInput: { maxLength: 600 } }}
                        />
                        {total ? (
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                {t("workersApp.materials.request.total", "Estimated total: {{amount}}", { amount: money(total, lang) })}
                            </Typography>
                        ) : null}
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
                                {mine?.status === "pending" ? t("workersApp.materials.request.update", "Update my request") : t("workersApp.materials.request.send", "Send my request")}
                            </Button>
                            {mine?.status === "pending" && (
                                <Button onClick={() => setEditing(false)} disabled={busy}>
                                    {t("workersApp.form.cancel", "Cancel")}
                                </Button>
                            )}
                        </Stack>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {t("workersApp.materials.request.privacy", "Your number is shared with the seller only if he accepts.")}
                        </Typography>
                    </Stack>
                ))}
        </SidebarCard>
    );
}
