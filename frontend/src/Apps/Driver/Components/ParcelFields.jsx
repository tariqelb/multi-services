// src/Apps/Driver/Components/ParcelFields.jsx
// "Send a parcel" form: size, what it is, fragile, where exactly to collect
// it, who receives it (name + phone, seen only by the chosen driver).

import { useTranslation } from "react-i18next";
import { Alert, Box, FormControlLabel, Stack, Switch, TextField, Typography } from "@mui/material";

import { ChoiceChips } from "../../../Components/ui/FormKit";

export default function ParcelFields({ value, onChange, errors = {} }) {
    const { t } = useTranslation();
    const set = (field) => (next) => onChange({ ...value, [field]: next });
    const error = (field) => errors[`parcel.${field}`] || "";

    return (
        <Stack spacing={2}>
            <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("driverApp.parcel.size", "Size")}</Typography>
                <ChoiceChips
                    options={[
                        { value: "small", label: t("driverApp.parcel.sizes.small", "Small (envelope, small box)") },
                        { value: "medium", label: t("driverApp.parcel.sizes.medium", "Medium (a bag)") },
                        { value: "large", label: t("driverApp.parcel.sizes.large", "Large (big box, in the boot)") },
                    ]}
                    value={value.size}
                    onChange={set("size")}
                />
            </Box>
            <TextField
                required
                label={t("driverApp.parcel.description", "What do you send?")}
                placeholder={t("driverApp.parcel.descriptionPlaceholder", "e.g. papers in an envelope, a bag of clothes, keys")}
                value={value.description}
                onChange={(event) => set("description")(event.target.value)}
                error={Boolean(error("description"))}
                helperText={error("description")}
                inputProps={{ maxLength: 200 }}
            />
            <FormControlLabel control={<Switch checked={value.fragile} onChange={(event) => set("fragile")(event.target.checked)} />} label={t("driverApp.parcel.fragile", "Fragile, handle with care")} />
            <TextField
                multiline
                minRows={2}
                label={t("driverApp.parcel.pickupNote", "Where exactly to collect it (optional)")}
                placeholder={t("driverApp.parcel.pickupNotePlaceholder", "e.g. the pharmacy next to the mosque, ask for Ahmed")}
                value={value.pickupNote}
                onChange={(event) => set("pickupNote")(event.target.value)}
                inputProps={{ maxLength: 200 }}
            />
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                <TextField
                    required
                    fullWidth
                    label={t("driverApp.parcel.recipientName", "Who receives it")}
                    value={value.recipientName}
                    onChange={(event) => set("recipientName")(event.target.value)}
                    error={Boolean(error("recipientName"))}
                    helperText={error("recipientName")}
                    inputProps={{ maxLength: 80 }}
                />
                <TextField
                    required
                    fullWidth
                    type="tel"
                    label={t("driverApp.parcel.recipientPhone", "Recipient's phone")}
                    value={value.recipientPhone}
                    onChange={(event) => set("recipientPhone")(event.target.value)}
                    error={Boolean(error("recipientPhone"))}
                    helperText={error("recipientPhone") || t("driverApp.parcel.recipientPhoneHint", "Seen only by the driver you choose.")}
                    inputProps={{ maxLength: 20, dir: "ltr" }}
                />
            </Stack>
            <Alert severity="warning" variant="outlined">
                {t("driverApp.parcel.rules", "No money, valuables, medicines or forbidden items. The driver may look at the parcel before taking it.")}
            </Alert>
        </Stack>
    );
}
