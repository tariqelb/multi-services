// src/Apps/Driver/Components/PlaceField.jsx
// A place of a ride (pickup or destination): city, address or landmark, and
// an optional exact point ("my location" or chosen on the map). The point
// lets the nearest taxis receive the request.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Autocomplete, Box, Button, Chip, Stack, TextField } from "@mui/material";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";

import moroccanCities from "../../../data/moroccanCities";
import MapPickerDialog from "../../../Components/MapPicker/MapPickerDialog";
import { buildGoogleMapsLink, parseCoordinates } from "../../../Components/MapPicker/mapLinkUtils";
import { currentPosition, langOf } from "../driverFormat";

export default function PlaceField({ label, value, onChange, errors = {}, name, allowMyLocation = true, color = "#16A34A" }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [mapOpen, setMapOpen] = useState(false);
    const [locating, setLocating] = useState(false);
    const [locateError, setLocateError] = useState("");

    const city = moroccanCities.find((item) => item.en === value.city) || null;
    const hasPoint = value.lat != null && value.lng != null;
    const set = (patch) => onChange({ ...value, ...patch });

    const useMyLocation = async () => {
        setLocating(true);
        setLocateError("");
        const point = await currentPosition();
        setLocating(false);
        if (point) set(point);
        else setLocateError(t("driverApp.place.locateFailed", "Your position is not available. Allow the location in your browser or choose on the map."));
    };

    return (
        <Box>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.25 }}>
                <PlaceRoundedIcon sx={{ color }} />
                <Box component="span" sx={{ fontWeight: 800 }}>{label}</Box>
            </Stack>
            <Stack spacing={1.5}>
                <Autocomplete
                    options={moroccanCities}
                    value={city}
                    onChange={(_, option) => set({ city: option?.en || "" })}
                    getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
                    isOptionEqualToValue={(option, other) => option.en === other.en}
                    renderInput={(props) => (
                        <TextField
                            {...props}
                            name={`${name}.city`}
                            label={t("driverApp.place.city", "City")}
                            required
                            error={Boolean(errors[`${name}.city`])}
                            helperText={errors[`${name}.city`] || ""}
                        />
                    )}
                />
                <TextField
                    name={`${name}.address`}
                    label={t("driverApp.place.address", "Address, neighbourhood or landmark")}
                    placeholder={t("driverApp.place.addressHint", "e.g. Talborjt, near the mosque")}
                    value={value.address}
                    onChange={(event) => set({ address: event.target.value })}
                    error={Boolean(errors[`${name}.address`])}
                    helperText={errors[`${name}.address`] || locateError || ""}
                    inputProps={{ maxLength: 160 }}
                />
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                    {allowMyLocation && (
                        <Button size="small" variant="outlined" startIcon={<MyLocationRoundedIcon />} onClick={useMyLocation} disabled={locating}>
                            {locating ? t("driverApp.place.locating", "Locating...") : t("driverApp.place.myLocation", "My location")}
                        </Button>
                    )}
                    <Button size="small" variant="outlined" startIcon={<MapOutlinedIcon />} onClick={() => setMapOpen(true)}>
                        {t("driverApp.place.onMap", "Choose on the map")}
                    </Button>
                    {hasPoint && (
                        <Chip
                            size="small"
                            color="success"
                            variant="outlined"
                            icon={<PlaceRoundedIcon />}
                            label={t("driverApp.place.pointSet", "Exact place set")}
                            onDelete={() => set({ lat: null, lng: null })}
                        />
                    )}
                </Stack>
            </Stack>
            <MapPickerDialog
                open={mapOpen}
                onClose={() => setMapOpen(false)}
                initialValue={hasPoint ? buildGoogleMapsLink({ lat: value.lat, lng: value.lng }) : ""}
                searchHint={[value.address, value.city].filter(Boolean).join(", ")}
                onSelect={(link) => {
                    const point = parseCoordinates(link);
                    if (point) set({ lat: point.lat, lng: point.lng });
                    setMapOpen(false);
                }}
            />
        </Box>
    );
}
