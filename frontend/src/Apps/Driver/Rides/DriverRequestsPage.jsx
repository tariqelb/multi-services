// src/Apps/Driver/Rides/DriverRequestsPage.jsx
//
// /driver/requests — the taxi driver's page:
//   - Online / Offline switch (online drivers receive "now" requests; the
//     position, when allowed, sends them the ones nearby). While online and the
//     page is open, the position is refreshed every 4 minutes.
//   - rides I drive (accepted, in progress), then the open requests I can answer
//     (live), and the history.
// /driver/parcels (parcelsOnly) — the same page for parcel requests only:
// clients who send a parcel with a taxi going that way.

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Paper, Skeleton, Stack, Switch, Tab, Tabs, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import ViewListRoundedIcon from "@mui/icons-material/ViewListRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import MyLocationRoundedIcon from "@mui/icons-material/MyLocationRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import RideListItem from "../Components/RideListItem";
import RequestsMap from "../Components/RequestsMap";
import AlertSettings from "../Components/AlertSettings";
import useDriverLive from "../useDriverLive";
import { currentPosition, langOf, money } from "../driverFormat";
import { startLocationJob, stopLocationJob } from "../../../native/backgroundLocation";
import BackgroundLocationNotice from "../../../native/BackgroundLocationNotice";
import PricingShortcut from "../../../Components/Settings/PricingShortcut";

const HEARTBEAT_MS = 4 * 60 * 1000;

export default function DriverRequestsPage({ parcelsOnly = false }) {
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
    // Which requests: all, now, booked for later, parcels.
    const [kind, setKind] = useState(parcelsOnly ? "parcel" : "all");
    const lastCount = useRef(null);
    // Open requests as a list or on a map (kept on this device).
    const [view, setView] = useState(() => {
        try {
            return localStorage.getItem("driverRequestsView") === "map" ? "map" : "list";
        } catch {
            return "list";
        }
    });
    const [me, setMe] = useState(null);
    const changeView = (value) => {
        if (!value) return;
        setView(value);
        try {
            localStorage.setItem("driverRequestsView", value);
        } catch {
            /* private mode */
        }
    };

    // Map view: my position, to see how far the clients are.
    useEffect(() => {
        if (view !== "map" || me) return undefined;
        let cancelled = false;
        currentPosition({ timeout: 8000 }).then((point) => !cancelled && point && setMe(point));
        return () => {
            cancelled = true;
        };
    }, [view, me]);

    const load = useCallback(async () => {
        try {
            if (tab === "history") {
                const { data } = await axiosInstance.get("/driver/rides/driving", { params: { scope: "history" } });
                setHistory(parcelsOnly ? data.rides.filter((ride) => ride.service === "parcel") : data.rides);
                return;
            }
            const [forMe, driving] = await Promise.all([axiosInstance.get("/driver/requests/for-me"), axiosInstance.get("/driver/rides/driving")]);
            setProfile(forMe.data.profile);
            setRequests(forMe.data.requests);
            setRides(parcelsOnly ? driving.data.rides.filter((ride) => ride.service === "parcel") : driving.data.rides);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.requests.error", "Unable to load the ride requests."));
        } finally {
            setLoading(false);
        }
    }, [tab, t, parcelsOnly]);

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
        const count = parcelsOnly ? requests.filter((item) => item.service === "parcel").length : requests.length;
        if (lastCount.current !== null && count > lastCount.current) setNotice(parcelsOnly ? t("driverApp.parcels.newOne", "New parcel request!") : t("driverApp.requests.newOne", "New ride request!"));
        lastCount.current = count;
    }, [requests, loading, t, parcelsOnly]);

    const goOnline = async (online) => {
        try {
            setSwitching(true);
            const location = online ? await currentPosition() : null;
            if (location) setMe(location);
            const { data } = await axiosInstance.patch("/driver/me/online", { online, location });
            setProfile((current) => ({ ...current, online: data.online, hasLocation: data.hasLocation }));
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.requests.switchFailed", "Unable to change your status."));
        } finally {
            setSwitching(false);
        }
    };

    // Android app: online = the position keeps being sent with the phone locked.
    useEffect(() => {
        if (profile === undefined) return;
        if (profile?.online) startLocationJob("driverOnline");
        else stopLocationJob("driverOnline");
    }, [profile]);

    // Online and on this page: keep the position and "last seen" fresh.
    useEffect(() => {
        if (!profile?.online) return undefined;
        const timer = setInterval(async () => {
            const location = await currentPosition({ timeout: 8000 });
            if (location) setMe(location);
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
    const shown = requests.filter((item) => {
        if (kind === "parcel") return item.service === "parcel";
        if (kind === "all") return true;
        return item.service !== "parcel" && item.when === kind;
    });

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 980, mx: "auto" }}>
            <PageHeader
                icon={parcelsOnly ? <Inventory2OutlinedIcon /> : <CampaignRoundedIcon />}
                title={parcelsOnly ? t("driverApp.parcels.title", "Parcel requests") : t("driverApp.requests.title", "Ride requests")}
                subtitle={
                    parcelsOnly
                        ? t("driverApp.parcels.subtitle", "Clients send a parcel with a taxi going that way, in your city or to another city. Send your price; the client chooses.")
                        : t("driverApp.requests.subtitle", "Clients of your city ask for a taxi: send your price, the client chooses.")
                }
            />
            {parcelsOnly && profile && profile.acceptsParcels === false && (
                <Alert severity="warning" sx={{ mb: 2.5 }}>
                    {t("driverApp.parcels.off", "You do not carry parcels: turn on “I carry parcels” in the alert settings below to receive them.")}
                </Alert>
            )}

            {/* Online switch */}
            {tab === "now" && profile && (
                <Paper
                    variant="outlined"
                    sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", mb: 2.5, bgcolor: online ? "tint.F0FDF4" : "background.paper", borderColor: online ? "#86EFAC" : "divider" }}
                >
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                        <Box sx={{ flex: 1 }}>
                            <Typography sx={{ fontWeight: 900, fontSize: "1.15rem", color: online ? "tintText.166534" : "text.primary" }}>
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
                            {online && <BackgroundLocationNotice />}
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

            {tab === "now" && profile && <AlertSettings defaultOpen={parcelsOnly && profile.acceptsParcels === false} />}

            {/* My prices: a suggested price on each ride request (set in Settings) */}
            {tab === "now" && profile && !parcelsOnly && (
                <PricingShortcut
                    isSet={Boolean(profile.pricing?.perKm)}
                    summary={[
                        t("driverApp.pricing.summaryPerKm", "{{price}}/km", { price: money(t, profile.pricing?.perKm, lang) }),
                        profile.pricing?.minimum ? t("driverApp.pricing.summaryMinimum", "minimum {{price}}", { price: money(t, profile.pricing.minimum, lang) }) : "",
                    ]
                        .filter(Boolean)
                        .join(" · ")}
                    anchor="taxi-pricing"
                    sx={{ mb: 2 }}
                />
            )}

            <Tabs value={tab} onChange={(_, value) => setParams(value === "history" ? { tab: value } : {})} sx={{ mb: 2 }}>
                <Tab value="now" label={parcelsOnly ? t("driverApp.parcels.tabNow", "Parcels and current deliveries") : t("driverApp.requests.tabNow", "Requests and current rides")} />
                <Tab value="history" label={parcelsOnly ? t("driverApp.parcels.tabHistory", "My parcels history") : t("driverApp.requests.tabHistory", "My rides history")} />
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
                    {!history.length && (
                        <Typography sx={{ color: "text.secondary", textAlign: "center", py: 6 }}>
                            {parcelsOnly ? t("driverApp.parcels.emptyHistory", "No parcel carried yet.") : t("driverApp.requests.emptyHistory", "No ride yet.")}
                        </Typography>
                    )}
                </Stack>
            ) : (
                <Stack spacing={3}>
                    {rides.length > 0 && (
                        <Box>
                            <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.25 }}>
                                {parcelsOnly ? t("driverApp.parcels.current", "Parcels I carry") : t("driverApp.requests.current", "My current rides")}
                            </Typography>
                            <Stack spacing={1.5}>
                                {rides.map((ride) => (
                                    <RideListItem key={ride.id} request={ride} onClick={() => navigate(`/driver/rides/${ride.id}`)} extra={ride.client ? <Typography variant="body2" sx={{ fontWeight: 600 }}>{ride.client.name}</Typography> : null} />
                                ))}
                            </Stack>
                        </Box>
                    )}
                    <Box>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.25 }}>
                            <Typography variant="h6" sx={{ fontWeight: 800 }}>
                                {parcelsOnly
                                    ? t("driverApp.parcels.open", "Parcels waiting for a driver ({{count}})", { count: shown.length })
                                    : t("driverApp.requests.open", "Open requests ({{count}})", { count: requests.length })}
                            </Typography>
                            <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, value) => changeView(value)}>
                                <ToggleButton value="list" aria-label={t("driverApp.requests.listView", "List")}>
                                    <ViewListRoundedIcon fontSize="small" sx={{ marginInlineEnd: 0.5 }} />
                                    {t("driverApp.requests.listView", "List")}
                                </ToggleButton>
                                <ToggleButton value="map" aria-label={t("driverApp.requests.mapView", "Map")}>
                                    <MapRoundedIcon fontSize="small" sx={{ marginInlineEnd: 0.5 }} />
                                    {t("driverApp.requests.mapView", "Map")}
                                </ToggleButton>
                            </ToggleButtonGroup>
                        </Stack>
                        {!parcelsOnly && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 1.5 }}>
                            {[
                                ["all", t("driverApp.requests.kinds.all", "All"), requests.length],
                                ["now", t("driverApp.requests.kinds.now", "Now"), requests.filter((item) => item.service !== "parcel" && item.when === "now").length],
                                ["scheduled", t("driverApp.requests.kinds.scheduled", "Booked for later"), requests.filter((item) => item.service !== "parcel" && item.when === "scheduled").length],
                                ["parcel", t("driverApp.requests.kinds.parcel", "Parcels"), requests.filter((item) => item.service === "parcel").length],
                            ].map(([value, label, count]) => (
                                <Chip key={value} clickable color={kind === value ? "primary" : "default"} variant={kind === value ? "filled" : "outlined"} label={`${label} (${count})`} onClick={() => setKind(value)} />
                            ))}
                        </Stack>
                        )}
                        {view === "map" && shown.length > 0 && (
                            <Box sx={{ mb: 2 }}>
                                <RequestsMap requests={shown} me={me} onOpen={(request) => navigate(`/driver/rides/${request.id}`)} />
                            </Box>
                        )}
                        <Stack spacing={1.5}>
                            {shown.map((request, index) => (
                                <RideListItem
                                    key={request.id}
                                    number={view === "map" ? index + 1 : null}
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
                                            <Chip
                                                size="small"
                                                color="warning"
                                                label={
                                                    request.suggestedPrice
                                                        ? t("driverApp.requests.suggestedPrice", "Suggested: {{price}}", { price: money(t, request.suggestedPrice.amount, lang) })
                                                        : t("driverApp.requests.sendPrice", "Send a price")
                                                }
                                            />
                                        )
                                    }
                                />
                            ))}
                        </Stack>
                        {!shown.length && (
                            <Paper variant="outlined" sx={{ p: 4, borderRadius: "16px", textAlign: "center", color: "text.secondary" }}>
                                <Typography sx={{ fontWeight: 700, color: "text.primary" }}>
                                    {parcelsOnly ? t("driverApp.parcels.empty", "No parcel waiting right now") : t("driverApp.requests.empty", "No open request right now")}
                                </Typography>
                                <Typography variant="body2">{t("driverApp.requests.emptyHint", "New requests appear here at once, with a notification.")}</Typography>
                            </Paper>
                        )}
                    </Box>
                </Stack>
            )}
        </Box>
    );
}
