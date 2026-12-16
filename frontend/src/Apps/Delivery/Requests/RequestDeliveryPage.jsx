// src/Apps/Delivery/Requests/RequestDeliveryPage.jsx
//
// /delivery-man/request — post a delivery: pickup -> drop-off (address or a
// pin, the person there and his phone), now (urgent or not) or at a time, what
// (category, size, weight), "buy for me" (shop, items, about how much), cash
// to collect, an optional budget. Matching delivery men receive it and send
// their price. ?courier=<profile id>: only to that delivery man (with his
// estimated price). ?category=food preselects the category.
// Saved addresses fill a place in one tap. ?restaurant=<id> (from a restaurant
// page, "Send it with a delivery man") puts the restaurant as the pickup. ?repeat=<request id> fills the form from a past delivery.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, FormControlLabel, InputAdornment, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import ShoppingBasketOutlinedIcon from "@mui/icons-material/ShoppingBasketOutlined";
import TwoWheelerRoundedIcon from "@mui/icons-material/TwoWheelerRounded";

import axiosInstance from "../../../api/axiosInstance";
import PlaceField from "../../../Components/Places/PlaceField";
import { ChoiceChips, FormGrid, FormPage, FormPageHeader, FormSection, FormSubmitBar } from "../../../Components/ui/FormKit";
import { LOAD_SIZES, SERVICES, VEHICLE_TYPES, distanceKm, estimatePrice, fullName, langOf, loadLabel, money, serviceLabel, vehicleLabel } from "../courierFormat";
import { SaveAddressButton, SavedAddressChips } from "../Components/SavedAddresses";
import useSavedAddresses, { placeOf } from "../Components/useSavedAddresses";

const localInput = (date) => {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const emptyPlace = () => ({ city: "", address: "", lat: null, lng: null, contactName: "", contactPhone: "" });
const asText = (value) => (value === null || value === undefined ? "" : String(value));

/** A place of the form, with its saved-address chips and "Save this address". */
function PlaceBlock({ name, label, value, onChange, errors, color, addressHint, contactLabel, saved, children }) {
    const pick = (item) => {
        onChange({ ...value, ...placeOf(item) });
        saved.markUsed(item);
    };
    return (
        <Box>
            <SavedAddressChips addresses={saved.addresses} onPick={pick} onDelete={saved.remove} />
            <PlaceField name={name} label={label} value={value} onChange={onChange} errors={errors} color={color} addressHint={addressHint} />
            <ContactFields value={value} onChange={onChange} nameLabel={contactLabel} />
            {children}
            <SaveAddressButton place={value} onSave={saved.save} full={saved.full} />
        </Box>
    );
}

function ContactFields({ value, onChange, nameLabel }) {
    const { t } = useTranslation();
    return (
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 1.5 }}>
            <TextField size="small" fullWidth label={nameLabel} value={value.contactName} onChange={(event) => onChange({ ...value, contactName: event.target.value })} inputProps={{ maxLength: 60 }} />
            <TextField
                size="small"
                fullWidth
                type="tel"
                label={t("deliveryApp.place.contactPhone", "His phone (optional)")}
                value={value.contactPhone}
                onChange={(event) => onChange({ ...value, contactPhone: event.target.value })}
                inputProps={{ maxLength: 20, dir: "ltr" }}
                helperText={t("deliveryApp.place.contactHint", "Shown only to the delivery man you choose.")}
            />
        </Stack>
    );
}

export default function RequestDeliveryPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const courierId = params.get("courier") || "";
    const repeatId = params.get("repeat") || "";
    const restaurantId = params.get("restaurant") || "";
    const saved = useSavedAddresses();
    const [repeated, setRepeated] = useState(false);
    const [direct, setDirect] = useState(null);
    const [pickup, setPickup] = useState(emptyPlace);
    const [destination, setDestination] = useState(emptyPlace);
    const [when, setWhen] = useState("now");
    const [scheduledAt, setScheduledAt] = useState(() => localInput(new Date(Date.now() + 2 * 3600000)));
    const [urgent, setUrgent] = useState(false);
    const [category, setCategory] = useState(params.get("category") || (restaurantId ? "food" : ""));
    const [description, setDescription] = useState("");
    const [weightKg, setWeightKg] = useState("");
    const [loadSize, setLoadSize] = useState("small");
    const [errand, setErrand] = useState({ buy: params.get("buy") === "1", shop: "", items: "", amount: "" });
    const [cashToCollect, setCashToCollect] = useState("");
    const [vehicleType, setVehicleType] = useState("");
    const [budget, setBudget] = useState("");
    const [note, setNote] = useState("");
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!courierId) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/courier/couriers/${courierId}`)
            .then(({ data }) => {
                if (cancelled) return;
                setDirect(data.courier);
                setPickup((current) => (current.city ? current : { ...current, city: data.courier.baseCity }));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [courierId]);

    // From a restaurant page: the restaurant is the pickup ("buy for me" ready).
    useEffect(() => {
        if (!restaurantId) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/restaurant/restaurants/${restaurantId}`)
            .then(({ data }) => {
                const place = data.restaurant;
                if (cancelled || !place) return;
                setPickup({ ...emptyPlace(), city: place.city || "", address: [place.name, place.address].filter(Boolean).join(", "), lat: place.lat ?? null, lng: place.lng ?? null, contactName: place.name, contactPhone: place.contact?.phone || place.contact?.whatsappNumber || "" });
                setErrand((current) => ({ ...current, buy: true, shop: place.name }));
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [restaurantId]);

    // "Repeat this delivery": the same places, contacts and details.
    useEffect(() => {
        if (!repeatId) return undefined;
        let cancelled = false;
        axiosInstance
            .get(`/courier/requests/${repeatId}`)
            .then(({ data }) => {
                const old = data.request;
                if (cancelled || !old?.isMine) return;
                const place = (item) => ({ ...emptyPlace(), ...placeOf(item || {}) });
                setPickup(place(old.pickup));
                setDestination(place(old.destination));
                setCategory(old.category || "");
                setDescription(old.description || "");
                setWeightKg(asText(old.weightKg));
                setLoadSize(old.loadSize || "small");
                setErrand(old.errand?.buy ? { buy: true, shop: old.errand.shop || "", items: old.errand.items || "", amount: asText(old.errand.amount) } : { buy: false, shop: "", items: "", amount: "" });
                setCashToCollect(asText(old.cashToCollect));
                setVehicleType(old.vehicleType || "");
                setBudget(asText(old.budget));
                setNote(old.note || "");
                setRepeated(true);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [repeatId]);

    const submit = async () => {
        try {
            setSaving(true);
            setErrors({});
            setMessage("");
            const { data } = await axiosInstance.post("/courier/requests", {
                pickup,
                destination,
                when,
                scheduledAt: when === "scheduled" ? new Date(scheduledAt).toISOString() : null,
                urgent: when === "now" && urgent,
                category,
                description,
                weightKg: weightKg === "" ? null : weightKg,
                loadSize,
                errand: errand.buy ? { ...errand, amount: errand.amount === "" ? null : errand.amount } : { buy: false },
                cashToCollect: cashToCollect === "" ? null : cashToCollect,
                estimate,
                vehicleType,
                budget: budget === "" ? null : budget,
                note,
                ...(courierId ? { courierId } : {}),
            });
            navigate(`/delivery-man/requests/${data.requestId}`, { state: { reached: data.reached } });
        } catch (requestError) {
            const body = requestError.response?.data || {};
            setErrors(body.errors || {});
            setMessage(body.message || t("deliveryApp.request.failed", "Unable to post your request."));
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    const intercity = pickup.city && destination.city && pickup.city !== destination.city;
    const km = distanceKm(pickup, destination);
    // Estimated price with the chosen delivery man's prices (direct request).
    const estimate = direct
        ? estimatePrice(direct.price, { distanceKm: km, urgent: when === "now" && urgent, when, scheduledAt: when === "scheduled" ? scheduledAt : null, loadSize, errand })
        : null;

    return (
        <FormPage>
            <FormPageHeader
                icon={<TwoWheelerRoundedIcon />}
                badge={t("deliveryApp.form.badge", "Delivery man")}
                title={direct ? t("deliveryApp.request.titleDirect", "Ask {{name}} for a delivery", { name: fullName(direct) }) : t("deliveryApp.request.title", "Post a delivery")}
                subtitle={t("deliveryApp.request.subtitle", "Say what to pick up, where to bring it and when. Delivery men around send you their price; you choose one, or none.")}
            />
            {repeated && <Alert severity="success" sx={{ mb: 2 }}>{t("deliveryApp.request.repeated", "Filled from your past delivery: check it, then send.")}</Alert>}
            {direct && <Alert severity="info" sx={{ mb: 2 }}>{t("deliveryApp.request.directInfo", "This request goes to {{name}} only.", { name: fullName(direct) })}</Alert>}
            {message && <Alert severity="error" sx={{ mb: 2 }}>{message}</Alert>}

            <FormSection icon={<RouteRoundedIcon />} title={t("deliveryApp.request.route", "From where to where")} number={1}>
                <Stack spacing={3}>
                    <PlaceBlock
                        name="pickup"
                        label={t("deliveryApp.request.pickup", "Where to pick it up")}
                        value={pickup}
                        onChange={setPickup}
                        errors={errors}
                        color="#16A34A"
                        addressHint={t("deliveryApp.request.pickupHint", "Address, shop or restaurant name.")}
                        contactLabel={t("deliveryApp.place.pickupName", "Who gives it (optional)")}
                        saved={saved}
                    />

                    <PlaceBlock
                        name="destination"
                        label={t("deliveryApp.request.destination", "Where to deliver")}
                        value={destination}
                        onChange={setDestination}
                        errors={errors}
                        color="#DC2626"
                        contactLabel={t("deliveryApp.place.destinationName", "Who receives it (optional)")}
                        saved={saved}
                    />


                    {km != null && <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("deliveryApp.request.distance", "About {{km}} km in a straight line.", { km })}</Typography>}
                    {intercity && <Alert severity="info" icon={<RouteRoundedIcon />}>{t("deliveryApp.request.intercityInfo", "To another town: delivery men who go there receive your request.")}</Alert>}
                </Stack>
            </FormSection>

            <FormSection icon={<ScheduleRoundedIcon />} title={t("deliveryApp.request.when", "When")} number={2}>
                <Stack spacing={2}>
                    <ChoiceChips
                        options={[
                            { value: "now", label: t("deliveryApp.request.asap", "Now") },
                            { value: "scheduled", label: t("deliveryApp.request.onDate", "At a time") },
                        ]}
                        value={when}
                        onChange={setWhen}
                    />
                    {when === "scheduled" && (
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                            <TextField
                                type="datetime-local"
                                label={t("deliveryApp.request.date", "Date and time")}
                                value={scheduledAt}
                                onChange={(event) => setScheduledAt(event.target.value)}
                                error={Boolean(errors.scheduledAt)}
                                helperText={errors.scheduledAt || t("deliveryApp.request.dateHint", "Delivery men can answer until 30 minutes before.")}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Stack>
                    )}
                    {when === "now" && (
                        <>
                            <FormControlLabel control={<Switch checked={urgent} onChange={(event) => setUrgent(event.target.checked)} />} label={t("deliveryApp.request.urgent", "Urgent (some delivery men add an extra)")} />
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("deliveryApp.request.asapHint", "Your request stays open 2 hours. Each delivery man says when he can pick it up.")}</Typography>
                        </>
                    )}
                </Stack>
            </FormSection>

            <FormSection icon={<Inventory2OutlinedIcon />} title={t("deliveryApp.request.what", "What to deliver")} number={3}>
                <Stack spacing={2.5}>
                    <Box>
                        <ChoiceChips options={SERVICES.map((item) => ({ value: item.value, label: serviceLabel(t, item.value) }))} value={category} onChange={setCategory} />
                        {errors.category && <Typography variant="caption" color="error">{errors.category}</Typography>}
                    </Box>
                    <TextField
                        required
                        multiline
                        minRows={3}
                        label={t("deliveryApp.request.description", "What is it?")}
                        placeholder={t("deliveryApp.request.descriptionHint", "e.g. A small box of clothes, a meal from a restaurant, a set of keys")}
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        error={Boolean(errors.description)}
                        helperText={errors.description}
                        inputProps={{ maxLength: 600 }}
                    />
                    <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("deliveryApp.request.size", "How big")}</Typography>
                        <ChoiceChips options={LOAD_SIZES.map((item) => ({ value: item.value, label: loadLabel(t, item.value) }))} value={loadSize} onChange={setLoadSize} />
                    </Box>
                    <FormGrid>
                        <TextField
                            type="number"
                            label={t("deliveryApp.request.weight", "Approximate weight (optional)")}
                            value={weightKg}
                            onChange={(event) => setWeightKg(event.target.value)}
                            InputProps={{ endAdornment: <InputAdornment position="end">kg</InputAdornment> }}
                            error={Boolean(errors.weightKg)}
                            helperText={errors.weightKg || t("deliveryApp.request.weightHint", "Only delivery men who carry it receive the request.")}
                        />
                        <TextField
                            select
                            label={t("deliveryApp.request.vehicle", "Delivered by")}
                            value={vehicleType}
                            onChange={(event) => setVehicleType(event.target.value)}
                            helperText={t("deliveryApp.request.vehicleHint", "“Any” reaches more delivery men.")}
                        >
                            <MenuItem value="">{t("deliveryApp.list.any", "Any")}</MenuItem>
                            {VEHICLE_TYPES.map((item) => (
                                <MenuItem key={item.value} value={item.value}>{vehicleLabel(t, item.value)}</MenuItem>
                            ))}
                        </TextField>
                    </FormGrid>
                </Stack>
            </FormSection>

            <FormSection icon={<ShoppingBasketOutlinedIcon />} title={t("deliveryApp.request.details", "Buy for me, cash and budget")} number={4}>
                <Stack spacing={2.5}>
                    <FormControlLabel
                        control={<Switch checked={errand.buy} onChange={(event) => setErrand({ ...errand, buy: event.target.checked })} />}
                        label={
                            <Box>
                                <Typography sx={{ fontWeight: 600 }}>{t("deliveryApp.request.buyForMe", "Buy it for me")}</Typography>
                                <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("deliveryApp.request.buyForMeHint", "The delivery man buys it and you pay him back on delivery (with his price).")}</Typography>
                            </Box>
                        }
                        sx={{ alignItems: "flex-start", "& .MuiSwitch-root": { mt: -0.5 } }}
                    />
                    {errand.buy && (
                        <FormGrid>
                            <TextField label={t("deliveryApp.request.shop", "Shop (optional)")} placeholder={t("deliveryApp.request.shopHint", "e.g. Marjane Founty, any pharmacy")} value={errand.shop} onChange={(event) => setErrand({ ...errand, shop: event.target.value })} inputProps={{ maxLength: 120 }} />
                            <TextField
                                type="number"
                                required
                                label={t("deliveryApp.request.amount", "It costs about")}
                                value={errand.amount}
                                onChange={(event) => setErrand({ ...errand, amount: event.target.value })}
                                InputProps={{ endAdornment: <InputAdornment position="end">{t("deliveryApp.currency", "MAD")}</InputAdornment> }}
                                error={Boolean(errors["errand.amount"])}
                                helperText={errors["errand.amount"] || t("deliveryApp.request.amountHint", "Only delivery men who can advance it receive the request.")}
                            />
                            <TextField
                                required
                                multiline
                                minRows={2}
                                label={t("deliveryApp.request.items", "What to buy")}
                                placeholder={t("deliveryApp.request.itemsHint", "e.g. 2 bread, 1 L milk, a pack of water")}
                                value={errand.items}
                                onChange={(event) => setErrand({ ...errand, items: event.target.value })}
                                inputProps={{ maxLength: 500 }}
                                error={Boolean(errors["errand.items"])}
                                helperText={errors["errand.items"]}
                                sx={{ gridColumn: "1 / -1" }}
                            />
                        </FormGrid>
                    )}
                    <FormGrid>
                        <TextField
                            type="number"
                            label={t("deliveryApp.request.cash", "Cash to collect from the recipient (optional)")}
                            value={cashToCollect}
                            onChange={(event) => setCashToCollect(event.target.value)}
                            InputProps={{ endAdornment: <InputAdornment position="end">{t("deliveryApp.currency", "MAD")}</InputAdornment> }}
                            error={Boolean(errors.cashToCollect)}
                            helperText={errors.cashToCollect || t("deliveryApp.request.cashHint", "For sellers: he collects the price of the item and gives it back to you.")}
                        />
                        <TextField
                            type="number"
                            label={t("deliveryApp.request.budget", "My budget for the delivery (optional)")}
                            value={budget}
                            onChange={(event) => setBudget(event.target.value)}
                            InputProps={{ endAdornment: <InputAdornment position="end">{t("deliveryApp.currency", "MAD")}</InputAdornment> }}
                            error={Boolean(errors.budget)}
                            helperText={errors.budget || t("deliveryApp.request.budgetHint", "Delivery men see it; they still send their own price.")}
                        />
                    </FormGrid>
                    <TextField
                        multiline
                        minRows={2}
                        label={t("deliveryApp.request.note", "Note for the delivery man (optional)")}
                        placeholder={t("deliveryApp.request.noteHint", "e.g. 3rd floor, ring twice; the order is in the name of Sara")}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        inputProps={{ maxLength: 400 }}
                    />
                    {estimate != null && (
                        <Alert severity="success" icon={false}>
                            <Typography variant="body2">{t("deliveryApp.request.estimate", "With {{name}}'s prices: about", { name: fullName(direct) })}</Typography>
                            <Typography sx={{ fontWeight: 900, fontSize: "1.3rem" }}>{money(t, estimate, lang)}</Typography>
                            <Typography variant="caption">{t("deliveryApp.request.estimateHint", "He confirms his price when he answers.")}</Typography>
                        </Alert>
                    )}
                </Stack>
            </FormSection>

            <FormSubmitBar
                title={t("deliveryApp.request.submitTitle", "No price to set")}
                subtitle={t("deliveryApp.request.submitHint", "Delivery men send you their price and can write to you. Their phone appears once you accept one; you get a code to give to the recipient.")}
                submitLabel={t("deliveryApp.request.submit", "Find a delivery man")}
                loadingLabel={t("deliveryApp.request.sending", "Sending...")}
                loading={saving}
                onSubmit={submit}
                onCancel={() => navigate(-1)}
                cancelLabel={t("deliveryApp.actions.cancel", "Cancel")}
            />
        </FormPage>
    );
}
