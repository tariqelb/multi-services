// src/Apps/Transporter/Requests/RequestTransportPage.jsx
//
// /transporter/request — post a transport request: from -> to (floors and
// lift at both ends), as soon as possible or on a date, what to move
// (category, description, approximate weight and size), helpers, what else
// (take apart furniture, packing), the vehicle wanted, an optional budget.
// Matching transporters receive it and send their price.
// ?transporter=<profile id>: the request goes to that transporter only.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, FormControlLabel, InputAdornment, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";

import axiosInstance from "../../../api/axiosInstance";
import PlaceField from "../../../Components/Places/PlaceField";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar } from "../../../Components/ui/FormKit";
import { EXTRAS, LOAD_SIZES, SERVICES, VEHICLE_TYPES, extraLabel, fullName, loadLabel, serviceLabel, vehicleLabel } from "../transporterFormat";

const localInput = (date) => {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const emptyPlace = () => ({ city: "", address: "", lat: null, lng: null, floor: 0, elevator: false });

function FloorFields({ value, onChange }) {
    const { t } = useTranslation();
    return (
        <Stack direction="row" spacing={2} sx={{ alignItems: "center", mt: 1.5, flexWrap: "wrap", rowGap: 1 }}>
            <TextField
                select
                size="small"
                label={t("transporterApp.place.floor", "Floor")}
                value={value.floor}
                onChange={(event) => onChange({ ...value, floor: Number(event.target.value) })}
                sx={{ minWidth: 150 }}
            >
                <MenuItem value={-1}>{t("transporterApp.place.basement", "Basement")}</MenuItem>
                <MenuItem value={0}>{t("transporterApp.place.ground", "Ground floor")}</MenuItem>
                {Array.from({ length: 15 }, (_, index) => (
                    <MenuItem key={index + 1} value={index + 1}>{t("transporterApp.place.floorN", "Floor {{count}}", { count: index + 1 })}</MenuItem>
                ))}
            </TextField>
            {value.floor > 0 && <FormControlLabel control={<Switch checked={value.elevator} onChange={(event) => onChange({ ...value, elevator: event.target.checked })} />} label={t("transporterApp.place.hasLift", "There is a lift")} />}
        </Stack>
    );
}

export default function RequestTransportPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const transporterId = params.get("transporter") || "";
    const [direct, setDirect] = useState(null);
    const [pickup, setPickup] = useState(emptyPlace);
    const [destination, setDestination] = useState(emptyPlace);
    const [when, setWhen] = useState("now");
    const [scheduledAt, setScheduledAt] = useState(() => localInput(new Date(Date.now() + 26 * 3600000)));
    const [flexibleDate, setFlexibleDate] = useState(false);
    const [category, setCategory] = useState(params.get("category") || "");
    const [description, setDescription] = useState("");
    const [weightKg, setWeightKg] = useState("");
    const [loadSize, setLoadSize] = useState("small");
    const [helpersNeeded, setHelpersNeeded] = useState(0);
    const [extras, setExtras] = useState([]);
    const [vehicleType, setVehicleType] = useState("");
    const [budget, setBudget] = useState("");
    const [note, setNote] = useState("");
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!transporterId) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/transporter/transporters/${transporterId}`)
            .then(({ data }) => {
                if (cancelled) return;
                setDirect(data.transporter);
                setPickup((current) => (current.city ? current : { ...current, city: data.transporter.baseCity }));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [transporterId]);

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const { data } = await axiosInstance.post("/transporter/requests", {
                pickup,
                destination,
                when,
                scheduledAt: when === "scheduled" ? new Date(scheduledAt).toISOString() : null,
                flexibleDate,
                category,
                description,
                weightKg: weightKg === "" ? null : weightKg,
                loadSize,
                helpersNeeded,
                extras,
                vehicleType,
                budget: budget === "" ? null : budget,
                note,
                ...(transporterId ? { transporterId } : {}),
            });
            navigate(`/transporter/requests/${data.requestId}`, { state: { reached: data.reached } });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("transporterApp.request.failed", "Unable to post your request."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    const intercity = pickup.city && destination.city && pickup.city !== destination.city;

    return (
        <FormPage>
            <FormPageHeader
                icon={<LocalShippingRoundedIcon />}
                badge={t("transporterApp.form.badge", "Transporter")}
                title={direct ? t("transporterApp.request.titleDirect", "Ask {{name}} to move your things", { name: fullName(direct) }) : t("transporterApp.request.title", "Post a transport request")}
                subtitle={t("transporterApp.request.subtitle", "Say what to move, from where to where and when. Transporters with the right vehicle send you their price; you choose one, or none.")}
            />
            {direct && <Alert severity="info" sx={{ mb: 2 }}>{t("transporterApp.request.directInfo", "This request goes to {{name}} only.", { name: fullName(direct) })}</Alert>}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<RouteRoundedIcon />} title={t("transporterApp.request.route", "From where to where")} number={1}>
                <Stack spacing={3}>
                    <Box>
                        <PlaceField name="pickup" label={t("transporterApp.request.pickup", "Where to load")} value={pickup} onChange={setPickup} errors={errors} color="#16A34A" />
                        <FloorFields value={pickup} onChange={setPickup} />
                    </Box>
                    <Box>
                        <PlaceField name="destination" label={t("transporterApp.request.destination", "Where to deliver")} value={destination} onChange={setDestination} errors={errors} color="#DC2626" allowMyLocation={false} />
                        <FloorFields value={destination} onChange={setDestination} />
                    </Box>
                    {intercity && <Alert severity="info" icon={<RouteRoundedIcon />}>{t("transporterApp.request.intercityInfo", "City to city: transporters of both cities who make this trip receive your request.")}</Alert>}
                </Stack>
            </FormSection>

            <FormSection icon={<ScheduleRoundedIcon />} title={t("transporterApp.request.when", "When")} number={2}>
                <Stack spacing={2}>
                    <ChoiceChips
                        options={[
                            { value: "now", label: t("transporterApp.request.asap", "As soon as possible") },
                            { value: "scheduled", label: t("transporterApp.request.onDate", "On a date") },
                        ]}
                        value={when}
                        onChange={setWhen}
                    />
                    {when === "scheduled" && (
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                            <TextField
                                type="datetime-local"
                                label={t("transporterApp.request.date", "Date and time")}
                                value={scheduledAt}
                                onChange={(event) => setScheduledAt(event.target.value)}
                                error={Boolean(errors.scheduledAt)}
                                helperText={errors.scheduledAt || t("transporterApp.request.dateHint", "Transporters can answer until one hour before.")}
                                InputLabelProps={{ shrink: true }}
                            />
                            <FormControlLabel control={<Switch checked={flexibleDate} onChange={(event) => setFlexibleDate(event.target.checked)} />} label={t("transporterApp.request.flexible", "The date is flexible")} />
                        </Stack>
                    )}
                    {when === "now" && <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("transporterApp.request.asapHint", "Your request stays open 6 hours. Each transporter says when he can come.")}</Typography>}
                </Stack>
            </FormSection>

            <FormSection icon={<Inventory2OutlinedIcon />} title={t("transporterApp.request.what", "What to move")} number={3}>
                <Stack spacing={2.5}>
                    <Box>
                        <ChoiceChips options={SERVICES.map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))} value={category} onChange={setCategory} />
                        {errors.category && <Typography variant="caption" color="error">{errors.category}</Typography>}
                    </Box>
                    <TextField
                        required
                        multiline
                        minRows={3}
                        label={t("transporterApp.request.description", "Describe what to move")}
                        placeholder={t("transporterApp.request.descriptionHint", "e.g. A fridge, a washing machine, 2 beds, a wardrobe and about 15 boxes")}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        error={Boolean(errors.description)}
                        helperText={errors.description}
                        inputProps={{ maxLength: 600 }}
                    />
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("transporterApp.request.size", "How much")}</Typography>
                        <ChoiceChips options={LOAD_SIZES.map((item) => ({ value: item.value, label: loadLabel(t, item.value) }))} value={loadSize} onChange={setLoadSize} />
                    </Box>
                    <FormGrid>
                        <TextField
                            type="number"
                            label={t("transporterApp.request.weight", "Approximate weight (optional)")}
                            value={weightKg}
                            onChange={(event) => setWeightKg(event.target.value)}
                            InputProps={{ endAdornment: <InputAdornment position="end">kg</InputAdornment> }}
                            error={Boolean(errors.weightKg)}
                            helperText={errors.weightKg || t("transporterApp.request.weightHint", "Only vehicles that carry it receive the request.")}
                        />
                        <TextField
                            select
                            label={t("transporterApp.request.vehicle", "Vehicle wanted")}
                            value={vehicleType}
                            onChange={(event) => setVehicleType(event.target.value)}
                            helperText={t("transporterApp.request.vehicleHint", "“Any” reaches more transporters.")}
                        >
                            <MenuItem value="">{t("transporterApp.list.any", "Any")}</MenuItem>
                            {VEHICLE_TYPES.map((item) => (
                                <MenuItem key={item.value} value={item.value}>{vehicleLabel(t, item.value)}</MenuItem>
                            ))}
                        </TextField>
                    </FormGrid>
                </Stack>
            </FormSection>

            <FormSection icon={<TuneRoundedIcon />} title={t("transporterApp.request.details", "Help and budget")} number={4}>
                <Stack spacing={2.5}>
                    <FormGrid>
                        <TextField
                            select
                            label={t("transporterApp.request.helpers", "Helpers to load")}
                            value={helpersNeeded}
                            onChange={(event) => setHelpersNeeded(Number(event.target.value))}
                        >
                            <MenuItem value={0}>{t("transporterApp.request.noHelpers", "No, I load myself")}</MenuItem>
                            {[1, 2, 3, 4].map((value) => (
                                <MenuItem key={value} value={value}>{t("transporterApp.request.helpersN", "{{count}} helpers", { count: value })}</MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            type="number"
                            label={t("transporterApp.request.budget", "My budget (optional)")}
                            value={budget}
                            onChange={(event) => setBudget(event.target.value)}
                            InputProps={{ endAdornment: <InputAdornment position="end">{t("transporterApp.currency", "MAD")}</InputAdornment> }}
                            error={Boolean(errors.budget)}
                            helperText={errors.budget || t("transporterApp.request.budgetHint", "Transporters see it; they still send their own price.")}
                        />
                    </FormGrid>
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("transporterApp.request.extras", "I also need")}</Typography>
                        <ChoiceChips multiple options={EXTRAS.filter((item) => item.value !== "helpers").map((item) => ({ value: item.value, label: extraLabel(t, item.value) }))} value={extras} onChange={setExtras} />
                    </Box>
                    <TextField
                        multiline
                        minRows={2}
                        label={t("transporterApp.request.note", "Note for the transporter (optional)")}
                        placeholder={t("transporterApp.request.noteHint", "e.g. Narrow street, park in front of the pharmacy")}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        inputProps={{ maxLength: 400 }}
                    />
                </Stack>
            </FormSection>

            <FormSubmitBar
                title={t("transporterApp.request.submitTitle", "No price to set")}
                subtitle={t("transporterApp.request.submitHint", "Transporters send you their price and can write to you. Their phone appears once you accept one.")}
                submitLabel={t("transporterApp.request.submit", "Find a transporter")}
                loadingLabel={t("transporterApp.request.sending", "Sending...")}
                loading={saving}
                onSubmit={submit}
                onCancel={() => navigate(-1)}
                cancelLabel={t("transporterApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
