// src/Apps/Driver/Profile/MyDriverProfile.jsx
//
// /driver/me — my profile in Taxi driver, the same page as the property,
// vehicle and Daily worker "My profile":
//   - header: photo, name, my city and taxi, online / hidden, my rating as a driver;
//   - counters (a click opens the tab);
//   - my personal information and social media (the account, same everywhere);
//   - what is special to taxi drivers: request alerts, online, hide, delete;
//   - my activity (earnings, rides);
//   - tabs: rides I drove · shared trips · my taxi requests · trips I booked ·
//     favourite drivers · reviews
//     (?tab=<name> opens one).
// Without a driver profile the page still shows my account, my requests and
// bookings, with a "Become a taxi driver" call.

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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
    Tab,
    Tabs,
    Typography,
} from "@mui/material";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";
import RouteRoundedIcon from "@mui/icons-material/RouteRounded";
import ForkRightRoundedIcon from "@mui/icons-material/ForkRightRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import EventSeatRoundedIcon from "@mui/icons-material/EventSeatRounded";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { MySocialLinksCard } from "../../../Components/Profile/SocialLinks";
import { PersonalInfoCard, ProfileHeaderCard, StatGrid } from "../../../Components/Profile/Summary/ProfileSummary";
import { useMyProfile } from "../../../Components/Profile/Summary/useMyProfile";
import AlertSettings from "../Components/AlertSettings";
import DriverAvatar from "../Components/DriverAvatar";
import ReviewsList from "../Components/ReviewsList";
import DriverStats from "./DriverStats";
import MyTaxiList from "./MyTaxiLists";
import FavoriteDriversList from "./FavoriteDriversList";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import { areaLabel, carText, cityName, langOf } from "../driverFormat";

const TABS = ["driven", "trips", "requests", "bookings", "favorites", "reviews"];

function Panel({ children, sx }) {
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2.5, ...sx }}>
            {children}
        </Paper>
    );
}

/** Online, hide, delete: what only a driver profile has. */
function DriverSettings({ profile, onChanged, setNotice }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const hidden = profile.status !== "active";

    const run = async (request, message) => {
        try {
            setBusy(true);
            await request();
            setNotice(message ? { severity: "success", message } : null);
            await onChanged();
        } catch (requestError) {
            setNotice({ severity: "error", message: requestError.response?.data?.message || t("driverApp.actions.failed", "Something went wrong. Please try again.") });
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Panel sx={{ bgcolor: profile.online ? "#F0FDF4" : undefined, borderColor: profile.online ? "#86EFAC" : undefined }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {profile.online ? t("driverApp.requests.youAreOnline", "You are online") : t("driverApp.requests.youAreOffline", "You are offline")}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                    {t("driverApp.me.requestsText", "Go online and send your prices.")}
                </Typography>
                <Button fullWidth variant="contained" color={profile.online ? "success" : "primary"} startIcon={<CampaignRoundedIcon />} onClick={() => navigate("/driver/requests")}>
                    {t("driverApp.nav.requests", "Ride requests")}
                </Button>
            </Panel>

            <AlertSettings />

            <Panel>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                    {t("driverApp.me.manage", "Driver profile")}
                </Typography>
                <Stack spacing={1}>
                    <Button
                        variant="outlined"
                        startIcon={hidden ? <VisibilityOutlinedIcon /> : <VisibilityOffOutlinedIcon />}
                        disabled={busy}
                        onClick={() =>
                            run(
                                () => axiosInstance.patch("/driver/me/visibility", { status: hidden ? "active" : "hidden" }),
                                hidden ? t("driverApp.me.shownNotice", "Your profile is visible again.") : t("driverApp.me.hiddenText", "Your profile is hidden: clients do not see you and you receive no request.")
                            )
                        }
                    >
                        {hidden ? t("driverApp.me.show", "Show my profile") : t("driverApp.me.hide", "Hide my profile")}
                    </Button>
                    <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={busy} onClick={() => setConfirmDelete(true)}>
                        {t("driverApp.me.delete", "Delete my driver profile")}
                    </Button>
                </Stack>
            </Panel>

            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
                <DialogTitle>{t("driverApp.me.deleteTitle", "Delete your driver profile?")}</DialogTitle>
                <DialogContent>
                    <Typography>
                        {t("driverApp.me.deleteText", "Your profile and taxi photos are deleted, your upcoming shared trips are cancelled. Your past rides stay in your clients' history.")}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)}>{t("driverApp.actions.keep", "Keep it")}</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            setConfirmDelete(false);
                            run(() => axiosInstance.delete("/driver/me"), t("driverApp.me.deleted", "Your driver profile is deleted."));
                        }}
                    >
                        {t("driverApp.me.deleteConfirm", "Delete")}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}

function NoDriverProfile() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 5, px: 2, border: "1px dashed #CBD5E1", borderRadius: 3 }}>
            <LocalTaxiRoundedIcon sx={{ fontSize: 52, color: "#CA8A04" }} />
            <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("driverApp.me.emptyTitle", "You are a taxi driver?")}</Typography>
            <Typography sx={{ color: "text.secondary", maxWidth: 520 }}>
                {t("driverApp.me.emptyText", "Publish your profile: clients of your city ask for a taxi, you send your price, they choose. Free.")}
            </Typography>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/driver/publish")}>
                {t("driverApp.nav.publish", "Publish my driver profile")}
            </Button>
        </Stack>
    );
}

export default function MyDriverProfile() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const { profile: account, loading: accountLoading } = useMyProfile();
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "driven";

    const [profile, setProfile] = useState(null);
    const [summary, setSummary] = useState(null);
    const [reviews, setReviews] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState(null);

    const load = useCallback(async () => {
        const [mine, publications] = await Promise.allSettled([axiosInstance.get("/driver/me"), axiosInstance.get("/driver/me/publications")]);
        if (mine.status === "fulfilled") setProfile(mine.value.data.profile || null);
        else setNotice({ severity: "error", message: mine.reason?.response?.data?.message || t("driverApp.form.loadFailed", "Unable to load your driver profile.") });
        if (publications.status === "fulfilled") setSummary(publications.value.data);
        setLoading(false);
    }, [t, setNotice]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    // Reviews tab: my ratings as a driver (and as a client).
    useEffect(() => {
        if (tab !== "reviews" || reviews) return undefined;
        let cancelled = false;
        axiosInstance
            .get("/driver/reviews/mine")
            .then(({ data }) => !cancelled && setReviews(data))
            .catch(() => !cancelled && setReviews({ asDriver: { reviews: [] }, asClient: { reviews: [] } }));
        return () => {
            cancelled = true;
        };
    }, [tab, reviews]);

    const open = (value) => setParams(value === "driven" ? {} : { tab: value }, { replace: true });

    if (loading || (accountLoading && !account?.firstName && !account?.email)) {
        return (
            <Box sx={pagePaddingSx}>
                <Stack sx={{ alignItems: "center", py: 10 }}>
                    <CircularProgress />
                </Stack>
            </Box>
        );
    }

    const counts = summary?.counts || {};
    const rating = summary?.rating || { averageRating: 0, totalReviews: 0 };
    const user = { ...account, profileImage: account?.profileImage || summary?.user?.profileImage };
    const hidden = profile && profile.status !== "active";
    const asSummary = (group) =>
        group ? { averageRating: group.averageRating || 0, totalReviews: group.totalReviews || 0, reviews: (group.reviews || []).map((review) => ({ ...review, reviewer: review.person })) } : null;

    const tabs = [
        { value: "driven", icon: <RouteRoundedIcon />, label: t("driverApp.me.tabs.driven", "Rides I drove ({{count}})", { count: counts.driven || 0 }) },
        { value: "trips", icon: <ForkRightRoundedIcon />, label: t("driverApp.me.tabs.trips", "My shared trips ({{count}})", { count: counts.trips || 0 }) },
        { value: "requests", icon: <ReceiptLongRoundedIcon />, label: t("driverApp.me.tabs.requests", "My taxi requests ({{count}})", { count: counts.requests || 0 }) },
        { value: "bookings", icon: <EventSeatRoundedIcon />, label: t("driverApp.me.tabs.bookings", "Trips I booked ({{count}})", { count: counts.bookings || 0 }) },
        { value: "favorites", icon: <FavoriteBorderRoundedIcon />, label: t("driverApp.me.tabs.favorites", "Favourite drivers ({{count}})", { count: counts.favorites || 0 }) },
        { value: "reviews", icon: <ReviewsOutlinedIcon />, label: t("driverApp.me.tabs.reviews", "Reviews ({{count}})", { count: rating.totalReviews || 0 }) },
    ];

    return (
        <Box sx={pagePaddingSx}>
            <Stack spacing={3}>
                {notice && (
                    <Alert severity={notice.severity} onClose={() => setNotice(null)}>
                        {notice.message}
                    </Alert>
                )}
                {hidden && <Alert severity="warning">{t("driverApp.me.hiddenText", "Your profile is hidden: clients do not see you and you receive no request.")}</Alert>}

                <ProfileHeaderCard
                    user={user}
                    avatar={<DriverAvatar person={user} size={112} online={profile?.online} />}
                    badge={profile ? t("driverApp.me.badge", "Taxi driver · {{city}}", { city: cityName(profile.baseCity, lang) }) : t("driverApp.me.noProfile", "No driver profile yet")}
                    chips={
                        profile ? (
                            <>
                                <Chip size="small" color={profile.online ? "success" : "default"} label={profile.online ? t("driverApp.online", "Online") : t("driverApp.offline", "Offline")} sx={{ fontWeight: 700 }} />
                                {hidden && <Chip size="small" color="warning" icon={<VisibilityOffOutlinedIcon />} label={t("driverApp.me.hidden", "Hidden")} />}
                                <Chip size="small" variant="outlined" icon={<LocationOnOutlinedIcon />} label={areaLabel(t, profile.serviceArea)} />
                                {carText(t, profile.car) && <Chip size="small" variant="outlined" icon={<LocalTaxiRoundedIcon />} label={[carText(t, profile.car), profile.taxiNumber ? `N° ${profile.taxiNumber}` : ""].filter(Boolean).join(" · ")} />}
                            </>
                        ) : null
                    }
                    rating={rating.averageRating}
                    totalReviews={rating.totalReviews}
                    onRatingClick={() => open("reviews")}
                    actions={
                        profile ? (
                            <>
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/driver/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("driverApp.details.edit", "Edit my profile")}
                                </Button>
                                <Button variant="outlined" startIcon={<OpenInNewRoundedIcon />} onClick={() => navigate(`/driver/${profile.id}`)} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("driverApp.me.publicPage", "See my public page")}
                                </Button>
                            </>
                        ) : (
                            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/driver/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                {t("driverApp.nav.publish", "Publish my driver profile")}
                            </Button>
                        )
                    }
                />

                <StatGrid
                    items={[
                        { key: "driven", label: t("driverApp.me.stats.driven", "Rides I drove"), value: counts.driven || 0, icon: RouteRoundedIcon, color: "#CA8A04", onClick: () => open("driven") },
                        { key: "views", label: t("driverApp.me.stats.views", "Visits on my page"), value: counts.views || 0, icon: VisibilityOutlinedIcon, color: "#16A34A" },
                        {
                            key: "trips",
                            label: t("driverApp.me.stats.trips", "Shared trips"),
                            value: counts.trips || 0,
                            note: counts.upcomingTrips ? t("driverApp.me.stats.upcoming", "{{count}} upcoming", { count: counts.upcomingTrips }) : "",
                            icon: ForkRightRoundedIcon,
                            color: "#2563EB",
                            onClick: () => open("trips"),
                        },
                        {
                            key: "requests",
                            label: t("driverApp.me.stats.requests", "My taxi requests"),
                            value: counts.requests || 0,
                            note: counts.activeRequests ? t("driverApp.me.stats.active", "{{count}} active", { count: counts.activeRequests }) : "",
                            icon: ReceiptLongRoundedIcon,
                            color: "#9333EA",
                            onClick: () => open("requests"),
                        },
                        { key: "bookings", label: t("driverApp.me.stats.bookings", "Trips I booked"), value: counts.bookings || 0, icon: EventSeatRoundedIcon, color: "#0D9488", onClick: () => open("bookings") },
                        { key: "favorites", label: t("driverApp.me.stats.favorites", "Favourite drivers"), value: counts.favorites || 0, icon: FavoriteBorderRoundedIcon, color: "#E11D48", onClick: () => open("favorites") },
                        { key: "reviews", label: t("driverApp.me.stats.reviews", "Reviews"), value: rating.totalReviews || 0, icon: ReviewsOutlinedIcon, color: "#0288D1", onClick: () => open("reviews") },
                    ]}
                />

                <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 360px" }, alignItems: "start" }}>
                    <Stack spacing={3} sx={{ minWidth: 0 }}>
                        <PersonalInfoCard profile={account} />
                        <MySocialLinksCard links={account?.socialLinks} />
                    </Stack>
                    <Stack spacing={2} sx={{ minWidth: 0 }}>
                        {profile ? <DriverSettings profile={profile} onChanged={load} setNotice={setNotice} /> : <NoDriverProfile />}
                    </Stack>
                </Box>

                {profile && <DriverStats />}

                <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
                    <Tabs
                        value={tab}
                        onChange={(_event, value) => open(value)}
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

                <Box role="tabpanel">
                    {tab === "reviews" ? (
                        reviews ? (
                            <Stack spacing={2.5}>
                                <Panel>
                                    <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("driverApp.reviews.asDriver", "As a taxi driver")}</Typography>
                                    <ReviewsList summary={asSummary(reviews.asDriver)} />
                                </Panel>
                                <Panel>
                                    <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("driverApp.reviews.asClient", "As a client")}</Typography>
                                    <ReviewsList summary={asSummary(reviews.asClient)} />
                                </Panel>
                            </Stack>
                        ) : (
                            <Stack sx={{ alignItems: "center", py: 5 }}>
                                <CircularProgress />
                            </Stack>
                        )
                    ) : tab === "favorites" ? (
                        <FavoriteDriversList />
                    ) : (
                        <MyTaxiList key={tab} kind={tab} />
                    )}
                </Box>
            </Stack>
        </Box>
    );
}

