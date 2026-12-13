// src/Apps/Driver/Profile/MyTaxiPublications.jsx
// /driver/publications — top bar "My publications" in Taxi driver, same idea as
// the property, vehicle and Daily worker pages: who I am and my rating,
// counters, then one tab per kind of publication:
//   trips (shared trips I posted) · requests (my taxi requests) · bookings · driven
// ?tab=<name> opens a tab.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Rating, Stack, Tab, Tabs, Typography } from "@mui/material";
import LibraryBooksOutlinedIcon from "@mui/icons-material/LibraryBooksOutlined";
import ForkRightRoundedIcon from "@mui/icons-material/ForkRightRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import EventSeatRoundedIcon from "@mui/icons-material/EventSeatRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useMyProfile } from "../../../Components/Profile/Summary/useMyProfile";
import DriverAvatar from "../Components/DriverAvatar";
import MyTaxiList from "./MyTaxiLists";
import { cityName, fullName, langOf } from "../driverFormat";

const TABS = ["trips", "requests", "bookings", "driven"];

function StatTile({ icon, label, value, note, onClick }) {
    return (
        <Paper
            variant="outlined"
            onClick={onClick}
            sx={{ p: 2, borderRadius: 3, cursor: onClick ? "pointer" : "default", display: "flex", gap: 1.5, alignItems: "center", minWidth: 0, transition: "border-color .2s", "&:hover": onClick ? { borderColor: "primary.main" } : undefined }}
        >
            <Box sx={{ width: 40, height: 40, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: "tint.FEF9C3", color: "tintText.A16207", flexShrink: 0 }}>{icon}</Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 22, lineHeight: 1.1 }}>{value}</Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", lineHeight: 1.3 }}>
                    {label}
                </Typography>
                {note ? (
                    <Typography variant="caption" sx={{ color: "success.dark", fontWeight: 700 }}>
                        {note}
                    </Typography>
                ) : null}
            </Box>
        </Paper>
    );
}

export default function MyTaxiPublications() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const { profile: account } = useMyProfile();
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "trips";

    const [data, setData] = useState(null);
    const [driver, setDriver] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        Promise.all([axiosInstance.get("/driver/me/publications"), axiosInstance.get("/driver/me").catch(() => ({ data: {} }))])
            .then(([publications, mine]) => {
                if (cancelled) return;
                setData(publications.data);
                setDriver(mine.data.profile || null);
            })
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("driverApp.publications.error", "Unable to load your publications.")));
        return () => {
            cancelled = true;
        };
    }, [t]);

    const open = (value) => setParams(value === "trips" ? {} : { tab: value }, { replace: true });

    if (error) {
        return (
            <Box sx={pagePaddingSx}>
                <Alert severity="error">{error}</Alert>
            </Box>
        );
    }
    if (!data) {
        return (
            <Box sx={pagePaddingSx}>
                <Stack sx={{ alignItems: "center", py: 10 }}>
                    <CircularProgress />
                </Stack>
            </Box>
        );
    }

    const counts = data.counts || {};
    const rating = data.rating || { averageRating: 0, totalReviews: 0 };
    const person = { ...account, profileImage: account?.profileImage || data.user?.profileImage };
    const name = fullName(person);

    const tabs = [
        { value: "trips", icon: <ForkRightRoundedIcon />, label: t("driverApp.me.tabs.trips", "My shared trips ({{count}})", { count: counts.trips || 0 }) },
        { value: "requests", icon: <ReceiptLongRoundedIcon />, label: t("driverApp.me.tabs.requests", "My taxi requests ({{count}})", { count: counts.requests || 0 }) },
        { value: "bookings", icon: <EventSeatRoundedIcon />, label: t("driverApp.me.tabs.bookings", "Trips I booked ({{count}})", { count: counts.bookings || 0 }) },
        { value: "driven", icon: <RouteRoundedIcon />, label: t("driverApp.me.tabs.driven", "Rides I drove ({{count}})", { count: counts.driven || 0 }) },
    ];

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader
                icon={<LibraryBooksOutlinedIcon />}
                title={t("topbar.myPublication", "My Publication")}
                subtitle={t("driverApp.publications.subtitle", "Your shared trips, your taxi requests and the rides you drove.")}
            />

            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 4, mt: 2.5 }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2.5} sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}>
                    <Stack direction="row" spacing={2} sx={{ alignItems: "center", minWidth: 0 }}>
                        <DriverAvatar person={person} size={80} online={driver?.online} />
                        <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                                <Typography variant="h5" sx={{ fontWeight: 800, overflowWrap: "anywhere" }}>
                                    {name || t("publicProfile.unknownUser", "User")}
                                </Typography>
                                {driver && <Chip size="small" color={driver.online ? "success" : "default"} label={driver.online ? t("driverApp.online", "Online") : t("driverApp.offline", "Offline")} sx={{ fontWeight: 700 }} />}
                                {driver && driver.status !== "active" && <Chip size="small" color="warning" label={t("driverApp.me.hidden", "Hidden")} />}
                            </Stack>
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                {driver ? t("driverApp.me.badge", "Taxi driver · {{city}}", { city: cityName(driver.baseCity, lang) }) : t("driverApp.me.noProfile", "No driver profile yet")}
                            </Typography>
                            {driver && (
                                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.5, cursor: "pointer" }} onClick={() => navigate("/driver/reviews?tab=mine")}>
                                    <Rating value={rating.averageRating || 0} precision={0.1} readOnly size="small" />
                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                        {rating.totalReviews ? Number(rating.averageRating).toFixed(1) : ""}
                                    </Typography>
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {t("driverApp.reviewsCount", "{{count}} reviews", { count: rating.totalReviews || 0 })}
                                    </Typography>
                                </Stack>
                            )}
                        </Box>
                    </Stack>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ flexShrink: 0 }}>
                        {driver ? (
                            <>
                                <Button variant="outlined" startIcon={<VisibilityOutlinedIcon />} onClick={() => navigate(`/driver/${driver.id}`)}>
                                    {t("driverApp.me.publicPage", "See my public page")}
                                </Button>
                                <Button variant="contained" startIcon={<ManageAccountsOutlinedIcon />} onClick={() => navigate("/driver/me")}>
                                    {t("driverApp.publications.manage", "Manage my profile")}
                                </Button>
                            </>
                        ) : (
                            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/driver/publish")}>
                                {t("driverApp.nav.publish", "Publish my driver profile")}
                            </Button>
                        )}
                    </Stack>
                </Stack>
            </Paper>

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", xl: "repeat(5, minmax(0, 1fr))" }, gap: 1.5, mt: 2 }}>
                <StatTile
                    icon={<ForkRightRoundedIcon />}
                    label={t("driverApp.me.stats.trips", "Shared trips")}
                    value={counts.trips || 0}
                    note={counts.upcomingTrips ? t("driverApp.me.stats.upcoming", "{{count}} upcoming", { count: counts.upcomingTrips }) : ""}
                    onClick={() => open("trips")}
                />
                <StatTile
                    icon={<ReceiptLongRoundedIcon />}
                    label={t("driverApp.me.stats.requests", "My taxi requests")}
                    value={counts.requests || 0}
                    note={counts.activeRequests ? t("driverApp.me.stats.active", "{{count}} active", { count: counts.activeRequests }) : ""}
                    onClick={() => open("requests")}
                />
                <StatTile icon={<EventSeatRoundedIcon />} label={t("driverApp.me.stats.bookings", "Trips I booked")} value={counts.bookings || 0} onClick={() => open("bookings")} />
                <StatTile icon={<RouteRoundedIcon />} label={t("driverApp.me.stats.driven", "Rides I drove")} value={counts.driven || 0} onClick={() => open("driven")} />
                <StatTile icon={<ReviewsOutlinedIcon />} label={t("driverApp.me.stats.reviews", "Reviews")} value={rating.totalReviews || 0} onClick={() => navigate("/driver/reviews?tab=mine")} />
            </Box>

            <Box sx={{ mt: 3, mb: 3, borderBottom: 1, borderColor: "divider" }}>
                <Tabs
                    value={tab}
                    onChange={(_, value) => open(value)}
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                    sx={{ "& .MuiTab-root": { minHeight: 52, textTransform: "none", fontWeight: 600, fontSize: { xs: 13, sm: 15 } } }}
                >
                    {tabs.map((item) => (
                        <Tab key={item.value} value={item.value} icon={item.icon} iconPosition="start" label={item.label} />
                    ))}
                </Tabs>
            </Box>

            <MyTaxiList key={tab} kind={tab} />
        </Box>
    );
}
