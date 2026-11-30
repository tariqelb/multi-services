// src/Apps/Driver/Profile/MyDriverProfile.jsx
//
// /driver/me — my taxi driver profile: summary, online switch shortcut,
// visibility, edit, delete, links to my requests, rides and trips.
// No profile yet: invitation to publish one.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Paper,
    Stack,
    Typography,
} from "@mui/material";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";
import ForkRightRoundedIcon from "@mui/icons-material/ForkRightRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import DriverAvatar from "../Components/DriverAvatar";
import RatingLine from "../Components/RatingLine";
import { areaLabel, carText, cityName, fullName, langOf } from "../driverFormat";

export default function MyDriverProfile() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const load = useCallback(async () => {
        try {
            const response = await axiosInstance.get("/driver/me");
            setData(response.data);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.form.loadFailed", "Unable to load your driver profile."));
        }
    }, [t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const act = async (fn) => {
        try {
            setBusy(true);
            await fn();
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.actions.failed", "Something went wrong. Please try again."));
        } finally {
            setBusy(false);
        }
    };

    if (!data && !error) return <Box sx={{ ...pagePaddingSx, display: "grid", placeItems: "center", minHeight: 300 }}><CircularProgress /></Box>;
    const profile = data?.profile;

    if (!profile) {
        return (
            <Box sx={{ ...pagePaddingSx, maxWidth: 760, mx: "auto" }}>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                <Paper variant="outlined" sx={{ p: 4, borderRadius: "18px", textAlign: "center" }}>
                    <LocalTaxiRoundedIcon sx={{ fontSize: 60, color: "#CA8A04" }} />
                    <Typography variant="h5" sx={{ fontWeight: 900, mt: 1 }}>{t("driverApp.me.emptyTitle", "You are a taxi driver?")}</Typography>
                    <Typography sx={{ color: "text.secondary", mt: 1, mb: 2.5 }}>
                        {t("driverApp.me.emptyText", "Publish your profile: clients of your city ask for a taxi, you send your price, they choose. Free.")}
                    </Typography>
                    <Button variant="contained" size="large" onClick={() => navigate("/driver/publish")}>{t("driverApp.nav.publish", "Publish my driver profile")}</Button>
                </Paper>
            </Box>
        );
    }

    const hidden = profile.status !== "active";
    const tile = (icon, title, text, onClick) => (
        <Paper variant="outlined" onClick={onClick} sx={{ p: 2, borderRadius: "14px", cursor: "pointer", "&:hover": { borderColor: "primary.main" } }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                {icon}
                <Box>
                    <Typography sx={{ fontWeight: 800 }}>{title}</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>{text}</Typography>
                </Box>
            </Stack>
        </Paper>
    );

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 980, mx: "auto" }}>
            {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
            {hidden && <Alert severity="warning" sx={{ mb: 2 }}>{t("driverApp.me.hiddenText", "Your profile is hidden: clients do not see you and you receive no request.")}</Alert>}

            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "18px", mb: 2.5, background: "linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 60%)" }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2.5} sx={{ alignItems: { sm: "center" } }}>
                    <DriverAvatar person={profile} size={84} online={profile.online} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                            <Typography variant="h5" sx={{ fontWeight: 900 }}>{fullName(profile)}</Typography>
                            <Chip size="small" color={profile.online ? "success" : "default"} label={profile.online ? t("driverApp.online", "Online") : t("driverApp.offline", "Offline")} />
                            {hidden && <Chip size="small" color="warning" label={t("driverApp.me.hidden", "Hidden")} />}
                        </Stack>
                        <RatingLine rating={profile.rating} rides={profile.completedRides} />
                        <Typography sx={{ color: "text.secondary", mt: 0.5 }}>
                            {cityName(profile.baseCity, lang)} · {areaLabel(t, profile.serviceArea)}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {[carText(t, profile.car), profile.taxiNumber ? `N° ${profile.taxiNumber}` : "", profile.car.plate].filter(Boolean).join(" · ")}
                        </Typography>
                    </Box>
                    <Stack spacing={1}>
                        <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/driver/publish")}>{t("driverApp.details.edit", "Edit my profile")}</Button>
                        <Button variant="outlined" startIcon={<OpenInNewRoundedIcon />} onClick={() => navigate(`/driver/${profile.id}`)}>{t("driverApp.me.publicPage", "See my public page")}</Button>
                    </Stack>
                </Stack>
            </Paper>

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0,1fr))" }, gap: 1.5, mb: 2.5 }}>
                {tile(<CampaignRoundedIcon color="warning" />, t("driverApp.nav.requests", "Ride requests"), t("driverApp.me.requestsText", "Go online and send your prices."), () => navigate("/driver/requests"))}
                {tile(<ForkRightRoundedIcon color="primary" />, t("driverApp.nav.myTrips", "My shared trips"), t("driverApp.me.tripsText", "Post a city to city trip and fill your taxi."), () => navigate("/driver/trips?tab=mine"))}
            </Box>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <Button
                    variant="outlined"
                    startIcon={hidden ? <VisibilityRoundedIcon /> : <VisibilityOffRoundedIcon />}
                    disabled={busy}
                    onClick={() => act(() => axiosInstance.patch("/driver/me/visibility", { status: hidden ? "active" : "hidden" }))}
                >
                    {hidden ? t("driverApp.me.show", "Show my profile") : t("driverApp.me.hide", "Hide my profile")}
                </Button>
                <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={busy} onClick={() => setConfirmDelete(true)}>
                    {t("driverApp.me.delete", "Delete my driver profile")}
                </Button>
            </Stack>

            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
                <DialogTitle>{t("driverApp.me.deleteTitle", "Delete your driver profile?")}</DialogTitle>
                <DialogContent>
                    <Typography>{t("driverApp.me.deleteText", "Your profile and taxi photos are deleted, your upcoming shared trips are cancelled. Your past rides stay in your clients' history.")}</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)}>{t("driverApp.actions.keep", "Keep it")}</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            setConfirmDelete(false);
                            act(() => axiosInstance.delete("/driver/me"));
                        }}
                    >
                        {t("driverApp.me.deleteConfirm", "Delete")}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
