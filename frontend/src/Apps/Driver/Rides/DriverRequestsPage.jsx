// src/Apps/Driver/Rides/DriverRequestsPage.jsx
//
// /driver/requests — the taxi driver's page:
//   - Online / Offline switch (online drivers receive "now" requests; the
//     position, when allowed, sends them the ones nearby). While online and the
//     page is open, the position is refreshed every 4 minutes.
//   - rides I drive (accepted, in progress), then the open requests I can answer
//     (live), and the history.

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Paper, Skeleton, Stack, Switch, Tab, Tabs, Typography } from "@mui/material";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import RideListItem from "../Components/RideListItem";
import useDriverLive from "../useDriverLive";
import { currentPosition, langOf, money } from "../driverFormat";

const HEARTBEAT_MS = 4 * 60 * 1000;

export default function DriverRequestsPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = params.get("tab") === "history" ? "history" : "now";

    const [profile, setProfile] = useState(undefined); // undefined = loading, null = no driver profile
    const [requests, setRequests] = useState([]);
    const [rides, setRides] = useState([]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [switching, setSwitching] = useState(false);
    const [notice, setNotice] = useState("");
    const lastCount = useRef(null);

    const load = useCallback(async () => {
        try {
            if (tab === "history") {
                const { data } = await axiosInstance.get("/driver/rides/driving", { params: { scope: "history" } });
                setHistory(data.rides);
                return;
            }
            const [forMe, driving] = await Promise.all([axiosInstance.get("/driver/requests/for-me"), axiosInstance.get("/driver/rides/driving")]);
            setProfile(forMe.data.profile);
            setRequests(forMe.data.requests);
            setRides(driving.data.rides);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.requests.error", "Unable to load the ride requests."));
        } finally {
            setLoading(false);
        }
    }, [tab, t]);

    useEffect(() => {
        (async () => {
            setLoading(true);
            await load();
        })();
    }, [load]);
    useDriverLive(load, { pollMs: 30000 });

    // A new request arrived: short notice on the page.
    useEffect(() => {
        if (loading) return;
        if (lastCount.current !== null && requests.length > lastCount.current) setNotice(t("driverApp.requests.newOne", "New ride request!"));
        lastCount.current = requests.length;
    }, [requests, loading, t]);

    const goOnline = async (online) => {
        try {
            setSwitching(true);
            const location = online ? await currentPosition() : null;
            const { data } = await axiosInstance.patch("/driver/me/online", { online, location });
            setProfile((current) => ({ ...current, online: data.online, hasLocation: data.hasLocation }));
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.requests.switchFailed", "Unable to change your status."));
        } finally {
            setSwitching(false);
        }
    };

    // Online and on this page: keep the position and "last seen" fresh.
    useEffect(() => {
        if (!profile?.online) return undefined;
        const timer = setInterval(async () => {
            const location = await currentPosition({ timeout: 8000 });
            axiosInstance.patch("/driver/me/online", { online: true, location }).catch(() => {});
        }, HEARTBEAT_MS);
        return () => clearInterval(timer);
    }, [profile?.online]);

    if (profile === null && !loading) {
        return (
            <Box sx={{ ...pagePaddingSx, maxWidth: 760, mx: "auto" }}>
                <Paper variant="outlined" sx={{ p: 4, borderRadius: "18px", textAlign: "center" }}>
                    <LocalTaxiRoundedIcon sx={{ fontSize: 56, color: "#CA8A04" }} />
                    <Typography variant="h5" sx={{ fontWeight: 800, mt: 1 }}>{t("driverApp.requests.noProfileTitle", "Are you a taxi driver?")}</Typography>
                    <Typography sx={{ color: "text.secondary", mt: 1, mb: 2.5 }}>
                        {t("driverApp.requests.noProfileText", "Publish your driver profile to receive ride requests and send your prices.")}
                    </Typography>
                    <Button variant="contained" size="large" onClick={() => navigate("/driver/publish")}>{t("driverApp.nav.publish", "Publish my driver profile")}</Button>
                </Paper>
            </Box>
        );
    }

    const online = Boolean(profile?.online);

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 980, mx: "auto" }}>
            <PageHeader
                icon={<CampaignRoundedIcon />}
                title={t("driverApp.requests.title", "Ride requests")}
                subtitle={t("driverApp.requests.subtitle", "Clients of your city ask for a taxi: send your price, the client chooses.")}
            />

            {/* Online switch */}
            {tab === "now" && profile && (
                <Paper
                    variant="outlined"
                    sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", mb: 2.5, bgcolor: online ? "#F0FDF4" : "#fff", borderColor: online ? "#86EFAC" : "divider" }}
                >
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                        <Box sx={{ flex: 1 }}>
                            <Typography sx={{ fontWeight: 900, fontSize: "1.15rem", color: online ? "#166534" : "text.primary" }}>
                                {online ? t("driverApp.requests.youAreOnline", "You are online") : t("driverApp.requests.youAreOffline", "You are offline")}
                            </Typography>
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                {online
                                    ? t("driverApp.requests.onlineHint", "You receive the requests of clients near you. Keep this page open.")
                                    : t("driverApp.requests.offlineHint", "Go online to receive “now” requests. Bookings for later reach you anyway.")}
                            </Typography>
                            {online && (
                                <Chip
                                    size="small"
                                    sx={{ mt: 1 }}
                                    icon={<MyLocationRoundedIcon />}
                                    color={profile.hasLocation ? "success" : "default"}
                                    variant="outlined"
                                    label={profile.hasLocation ? t("driverApp.requests.locationOn", "Position shared: nearby requests first") : t("driverApp.requests.locationOff", "No position: all requests of your city")}
                                />
                            )}
                        </Box>
                        {profile.status !== "active" ? (
                            <Button variant="outlined" onClick={() => navigate("/driver/me")}>{t("driverApp.requests.hiddenProfile", "Your profile is hidden")}</Button>
                        ) : (
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                <Typography sx={{ fontWeight: 700 }}>{online ? t("driverApp.online", "Online") : t("driverApp.offline", "Offline")}</Typography>
                                <Switch color="success" checked={online} disabled={switching} onChange={(event) => goOnline(event.target.checked)} inputProps={{ "aria-label": t("driverApp.requests.toggle", "Online") }} />
                            </Stack>
                        )}
                    </Stack>
                </Paper>
            )}

            <Tabs value={tab} onChange={(_, value) => setParams(value === "history" ? { tab: value } : {})} sx={{ mb: 2 }}>
                <Tab value="now" label={t("driverApp.requests.tabNow", "Requests and current rides")} />
                <Tab value="history" label={t("driverApp.requests.tabHistory", "My rides history")} />
            </Tabs>

            {notice && (
                <Alert severity="success" icon={<NotificationsActiveRoundedIcon />} onClose={() => setNotice("")} sx={{ mb: 2 }}>
                    {notice}
                </Alert>
            )}
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {loading ? (
                <Stack spacing={1.5}>
                    {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={96} sx={{ borderRadius: 3 }} />)}
                </Stack>
            ) : tab === "history" ? (
                <Stack spacing={1.5}>
                    {history.map((ride) => (
                        <RideListItem key={ride.id} request={ride} onClick={() => navigate(`/driver/rides/${ride.id}`)} extra={ride.client ? <Typography variant="body2">{ride.client.name}</Typography> : null} />
                    ))}
                    {!history.length && <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>{t("driverApp.requests.emptyHistory", "No ride yet.")}</Typography>}
                </Stack>
            ) : (
                <Stack spacing={3}>
                    {rides.length > 0 && (
                        <Box>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.25 }}>{t("driverApp.requests.current", "My current rides")}</Typography>
                            <Stack spacing={1.5}>
                                {rides.map((ride) => (
                                    <RideListItem key={ride.id} request={ride} onClick={() => navigate(`/driver/rides/${ride.id}`)} extra={ride.client ? <Typography variant="body2" sx={{ fontWeight: 600 }}>{ride.client.name}</Typography> : null} />
                                ))}
                            </Stack>
                        </Box>
                    )}
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.25 }}>
                            {t("driverApp.requests.open", "Open requests ({{count}})", { count: requests.length })}
                        </Typography>
                        <Stack spacing={1.5}>
                            {requests.map((request) => (
                                <RideListItem
                                    key={request.id}
                                    request={request}
                                    onClick={() => navigate(`/driver/rides/${request.id}`)}
                                    extra={
                                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                                            {request.client && <Chip size="small" label={request.client.name} />}
                                            {request.direct && <Chip size="small" color="secondary" label={t("driverApp.requests.direct", "Asked you directly")} />}
                                            {request.distanceFromMe != null && <Chip size="small" variant="outlined" label={t("driverApp.ride.fromYou", "{{km}} km from you", { km: request.distanceFromMe })} />}
                                        </Stack>
                                    }
                                    badge={
                                        request.myOffer ? (
                                            <Chip
                                                size="small"
                                                color={request.myOffer.status === "pending" ? "success" : "default"}
                                                label={request.myOffer.status === "pending" ? t("driverApp.requests.yourPrice", "Your price: {{price}}", { price: money(t, request.myOffer.price, lang) }) : t("driverApp.offer.declined", "Declined")}
                                            />
                                        ) : (
                                            <Chip size="small" color="warning" label={t("driverApp.requests.sendPrice", "Send a price")} />
                                        )
                                    }
                                />
                            ))}
                        </Stack>
                        {!requests.length && (
                            <Paper variant="outlined" sx={{ p: 4, borderRadius: "16px", textAlign: "center", color: "text.secondary" }}>
                                <Typography sx={{ fontWeight: 700, color: "text.primary" }}>{t("driverApp.requests.empty", "No open request right now")}</Typography>
                                <Typography variant="body2">{t("driverApp.requests.emptyHint", "New requests appear here at once, with a notification.")}</Typography>
                            </Paper>
                        )}
                    </Box>
                </Stack>
            )}
        </Box>
    );
}
