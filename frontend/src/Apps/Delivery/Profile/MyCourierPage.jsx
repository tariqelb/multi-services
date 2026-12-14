// src/Apps/Delivery/Profile/MyCourierPage.jsx
//
// /delivery-man/me — my profile in Courier, the same page as the property,
// vehicle, Daily worker and Taxi driver "My profile":
//   - header: photo, name, my city and vehicle, available / hidden, my rating;
//   - counters (a click opens the tab or the page);
//   - my personal information and social media (the account, same everywhere);
//   - what is special to couriers: available now, request alerts (a summary,
//     the settings are in Settings), hide, delete;
//   - my activity (earnings, jobs);
//   - tabs: jobs I do · my delivery requests · saved couriers · reviews ·
//     portfolio (articles and videos of my moves, shared PortfolioSection)
//     (?tab=<name> opens one).
// Without a courier profile the page still shows my account, my requests
// and saved couriers, with a "Publish my vehicle" call.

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
    FormControlLabel,
    Paper,
    Skeleton,
    Stack,
    Switch,
    Tab,
    Tabs,
    Typography,
} from "@mui/material";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import WorkHistoryOutlinedIcon from "@mui/icons-material/WorkHistoryOutlined";
import BookmarksOutlinedIcon from "@mui/icons-material/BookmarksOutlined";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";

import axiosInstance from "../../../api/axiosInstance";
import { currentPosition } from "../../../Components/Places/placeUtils";
import useCourierLocation from "../useCourierLocation";
import BackgroundLocationNotice from "../../../native/BackgroundLocationNotice";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { MySocialLinksCard } from "../../../Components/Profile/SocialLinks";
import { PersonalInfoCard, ProfileHeaderCard, StatGrid } from "../../../Components/Profile/Summary/ProfileSummary";
import { useMyProfile } from "../../../Components/Profile/Summary/useMyProfile";
import CourierAvatar from "../Components/CourierAvatar";
import CourierAlertsSummary from "../Components/CourierAlertsSummary";
import CourierCard from "../Components/CourierCard";
import RequestListItem from "../Components/RequestListItem";
import MyReviewsPanel from "../../../Components/Reviews/MyReviewsPanel";
import PortfolioSection from "../../../Components/Profile/Portfolio/PortfolioSection";
import CourierStats from "./CourierStats";
import { areaLabel, cityName, kg, langOf, vehicleLabel } from "../courierFormat";
import ShareButton from "../../../Components/Share/ShareButton";

const TABS = ["jobs", "requests", "saved", "reviews", "portfolio"];

function Panel({ children, sx }) {
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2.5, ...sx }}>
            {children}
        </Paper>
    );
}

function Empty({ text, action }) {
    return (
        <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 5, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3, color: "text.secondary" }}>
            <Typography>{text}</Typography>
            {action}
        </Stack>
    );
}

/** Jobs I do (in progress first, then history), my requests, or my saved couriers. */
function MyDeliveryList({ kind }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [items, setItems] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                let list = [];
                if (kind === "jobs") {
                    const [current, history] = await Promise.all([
                        axiosInstance.get("/courier/jobs", { params: { tab: "current" } }),
                        axiosInstance.get("/courier/jobs", { params: { tab: "history" } }),
                    ]);
                    list = [...(current.data.jobs || []), ...(history.data.jobs || [])];
                } else if (kind === "requests") {
                    list = (await axiosInstance.get("/courier/requests/mine")).data.requests || [];
                } else {
                    list = (await axiosInstance.get("/courier/couriers", { params: { saved: "true", limit: 48 } })).data.couriers || [];
                }
                if (!cancelled) setItems(list);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("deliveryApp.me.actionFailed", "Something went wrong, try again."));
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [kind, t]);

    if (error) return <Alert severity="error">{error}</Alert>;
    if (!items) return <Stack spacing={1.5}>{[0, 1, 2].map((index) => <Skeleton key={index} variant="rounded" height={88} sx={{ borderRadius: 3 }} />)}</Stack>;

    if (kind === "saved") {
        if (!items.length) {
            return (
                <Empty
                    text={t("deliveryApp.saved.emptyHint", "Tap the bookmark of a delivery man to keep him here.")}
                    action={<Button variant="contained" onClick={() => navigate("/delivery-man")}>{t("deliveryApp.saved.browse", "Find a delivery man")}</Button>}
                />
            );
        }
        return (
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" } }}>
                {items.map((courier) => (
                    <CourierCard
                        key={courier.id}
                        courier={courier}
                        onClick={() => navigate(`/delivery-man/${courier.id}`)}
                        onSavedChange={(saved) => !saved && setItems((current) => current.filter((item) => item.id !== courier.id))}
                    />
                ))}
            </Box>
        );
    }

    if (!items.length) {
        return kind === "jobs" ? (
            <Empty
                text={t("deliveryApp.jobs.empty", "No job here yet.")}
                action={<Button variant="contained" startIcon={<CampaignOutlinedIcon />} onClick={() => navigate("/delivery-man/board")}>{t("deliveryApp.nav.board", "Requests for me")}</Button>}
            />
        ) : (
            <Empty
                text={t("deliveryApp.myRequests.empty", "Nothing here.")}
                action={<Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/delivery-man/request")}>{t("deliveryApp.myRequests.new", "New request")}</Button>}
            />
        );
    }
    return (
        <Stack spacing={1.25}>
            {items.map((request) => (
                <RequestListItem key={request.id} request={request} onClick={() => navigate(`/delivery-man/requests/${request.id}`)} />
            ))}
        </Stack>
    );
}

/** Available now, request alerts, hide, delete: what only a courier profile has. */
function CourierSettings({ profile, onChanged, setNotice }) {
    const { t, i18n } = useTranslation();
    const location = useCourierLocation(Boolean(profile.available && profile.shareLocation && profile.status === "active"), { stopWhenOff: true });
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [busy, setBusy] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const blocked = profile.status === "blocked";
    const hidden = profile.status !== "active";

    const run = async (request, message) => {
        try {
            setBusy(true);
            await request();
            setNotice(message ? { severity: "success", message } : null);
            await onChanged();
        } catch (requestError) {
            setNotice({ severity: "error", message: requestError.response?.data?.message || t("deliveryApp.me.actionFailed", "Something went wrong, try again.") });
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Panel sx={{ bgcolor: profile.available ? "tint.F0FDF4" : undefined, borderColor: profile.available ? "#86EFAC" : undefined }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {profile.available ? t("deliveryApp.board.availableTitle", "You are available") : t("deliveryApp.board.notAvailableTitle", "You are not marked as available")}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                    {t("deliveryApp.board.matching", "Requests from {{city}} for up to {{weight}}.", { city: cityName(profile.baseCity, lang), weight: kg(t, profile.vehicle?.capacityKg, lang) })}
                </Typography>
                <FormControlLabel
                    disabled={busy || hidden}
                    control={<Switch color="success" checked={Boolean(profile.available)} onChange={(event) => {
                                const available = event.target.checked;
                                run(async () => {
                                    // Going available: send the position at once (when he shows himself on the map).
                                    const point = available && profile.shareLocation ? await currentPosition({ timeout: 8000 }) : null;
                                    await axiosInstance.patch("/courier/me/available", { available, ...(point ? { location: point } : {}) });
                                });
                            }} />}
                    label={<Typography sx={{ fontWeight: 700 }}>{t("deliveryApp.availableNow", "Available now")}</Typography>}
                />
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1.5 }}>
                    {t("deliveryApp.me.availableHint", "Clients see you first and on the map. It turns off by itself after 8 hours.")}
                </Typography>
                {profile.available && profile.shareLocation && (
                    <Alert severity={location === "denied" ? "warning" : "info"} sx={{ mb: 1.5 }}>
                        {location === "denied"
                            ? t("deliveryApp.me.locationDenied", "Your position is not available: allow it in your browser to appear on the map near clients. Until then you appear at your city.")
                            : t("deliveryApp.me.locationOn", "While this page is open, your position is shared every few minutes. Clients only see an area of about 1 km.")}
                    </Alert>
                )}
                {profile.available && profile.shareLocation && <BackgroundLocationNotice sx={{ mt: 0, mb: 1.5 }} />}
                <Button fullWidth variant="contained" color={profile.available ? "success" : "primary"} startIcon={<CampaignOutlinedIcon />} onClick={() => navigate("/delivery-man/board")}>
                    {t("deliveryApp.nav.board", "Requests for me")}
                </Button>
            </Panel>

            <CourierAlertsSummary alerts={profile.alerts} stacked />

            <Panel>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                    {t("deliveryApp.me.manage", "Delivery man profile")}
                </Typography>
                <Stack spacing={1}>
                    {!blocked && (
                        <Button
                            variant="outlined"
                            startIcon={hidden ? <VisibilityOutlinedIcon /> : <VisibilityOffOutlinedIcon />}
                            disabled={busy}
                            onClick={() =>
                                run(
                                    () => axiosInstance.patch("/courier/me/visibility", { status: hidden ? "active" : "hidden" }),
                                    hidden ? t("deliveryApp.me.shownNotice", "Your profile is visible again.") : t("deliveryApp.me.hiddenText", "Your profile is hidden: clients do not see you and you receive no request.")
                                )
                            }
                        >
                            {hidden ? t("deliveryApp.me.show", "Show my profile") : t("deliveryApp.me.hide", "Hide my profile")}
                        </Button>
                    )}
                    <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={busy} onClick={() => setConfirmDelete(true)}>
                        {t("deliveryApp.me.deleteProfile", "Delete my delivery man profile")}
                    </Button>
                </Stack>
            </Panel>

            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>{t("deliveryApp.me.deleteTitle", "Delete my delivery man profile?")}</DialogTitle>
                <DialogContent>
                    <Typography sx={{ color: "text.secondary" }}>
                        {t("deliveryApp.me.deleteText", "Clients will no longer see you and your pending prices are withdrawn. Your past jobs and ratings stay.")}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)}>{t("deliveryApp.actions.keep", "Keep it")}</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            setConfirmDelete(false);
                            run(() => axiosInstance.delete("/courier/me"), t("deliveryApp.me.deleted", "Your delivery man profile is deleted."));
                        }}
                    >
                        {t("deliveryApp.me.delete", "Delete")}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}

function NoCourierProfile() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 5, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3 }}>
            <LocalShippingRoundedIcon sx={{ fontSize: 52, color: "#0891B2" }} />
            <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("deliveryApp.me.noProfileTitle", "You have a tricycle, a van or a truck?")}</Typography>
            <Typography sx={{ color: "text.secondary", maxWidth: 520 }}>
                {t("deliveryApp.me.noProfileText", "Publish your vehicle: clients of your city find you, and you receive their delivery requests to send your price. Free.")}
            </Typography>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/delivery-man/publish")}>
                {t("deliveryApp.me.publish", "Publish my vehicle")}
            </Button>
        </Stack>
    );
}

export default function MyCourierPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const { profile: account, loading: accountLoading } = useMyProfile();
    const [params, setParams] = useSearchParams();

    const [profile, setProfile] = useState(null);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [notice, setNotice] = useState(null);

    const load = useCallback(async () => {
        const [mine, counts] = await Promise.allSettled([axiosInstance.get("/courier/me"), axiosInstance.get("/courier/me/summary")]);
        if (mine.status === "fulfilled") setProfile(mine.value.data.profile || null);
        else setNotice({ severity: "error", message: mine.reason?.response?.data?.message || t("deliveryApp.me.loadFailed", "Unable to load your delivery man space.") });
        if (counts.status === "fulfilled") setSummary(counts.value.data);
        setLoading(false);
    }, [t, setNotice]);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    const defaultTab = profile ? "jobs" : "requests";
    const tab = TABS.includes(params.get("tab")) && (profile || !["jobs", "portfolio"].includes(params.get("tab"))) ? params.get("tab") : defaultTab;
    const open = (value) => setParams(value === defaultTab ? {} : { tab: value }, { replace: true });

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
    const rating = summary?.rating || profile?.rating || { average: 0, count: 0 };
    const hidden = profile && profile.status !== "active";
    const vehicleText = profile ? [vehicleLabel(t, profile.vehicle?.type), profile.vehicle?.capacityKg ? kg(t, profile.vehicle.capacityKg, lang) : ""].filter(Boolean).join(" · ") : "";

    const tabs = [
        ...(profile ? [{ value: "jobs", icon: <WorkHistoryOutlinedIcon />, label: t("deliveryApp.me.tabs.jobs", "Jobs I do ({{count}})", { count: (counts.jobs || 0) + (counts.activeJobs || 0) }) }] : []),
        { value: "requests", icon: <AssignmentOutlinedIcon />, label: t("deliveryApp.me.tabs.requests", "My delivery requests ({{count}})", { count: counts.requests || 0 }) },
        { value: "saved", icon: <BookmarksOutlinedIcon />, label: t("deliveryApp.me.tabs.saved", "Saved delivery men ({{count}})", { count: counts.saved || 0 }) },
        { value: "reviews", icon: <ReviewsOutlinedIcon />, label: t("deliveryApp.me.tabs.reviews", "Reviews ({{count}})", { count: rating.count || 0 }) },
        ...(profile ? [{ value: "portfolio", icon: <PhotoLibraryOutlinedIcon />, label: t("deliveryApp.me.tabs.portfolio", "Portfolio") }] : []),
    ];

    const stats = [
        ...(profile
            ? [
                  { key: "jobs", label: t("deliveryApp.me.jobsDone", "Jobs delivered"), value: counts.jobs || 0, icon: TaskAltRoundedIcon, color: "#0891B2", onClick: () => open("jobs") },
                  { key: "active", label: t("deliveryApp.me.activeJobs", "Jobs in progress"), value: counts.activeJobs || 0, icon: WorkHistoryOutlinedIcon, color: "#CA8A04", onClick: () => open("jobs") },
                  { key: "offers", label: t("deliveryApp.me.pendingOffers", "My prices waiting"), value: counts.pendingOffers || 0, icon: CampaignOutlinedIcon, color: "#9333EA", onClick: () => navigate("/delivery-man/board") },
                  { key: "views", label: t("deliveryApp.me.stats.views", "Visits on my page"), value: counts.views || 0, icon: VisibilityOutlinedIcon, color: "#16A34A" },
              ]
            : []),
        {
            key: "requests",
            label: t("deliveryApp.me.myRequests", "My delivery requests"),
            value: counts.requests || 0,
            note: counts.openRequests ? t("deliveryApp.me.stats.open", "{{count}} waiting for prices", { count: counts.openRequests }) : "",
            icon: AssignmentOutlinedIcon,
            color: "#2563EB",
            onClick: () => open("requests"),
        },
        { key: "saved", label: t("deliveryApp.me.saved", "Saved delivery men"), value: counts.saved || 0, icon: BookmarksOutlinedIcon, color: "#E11D48", onClick: () => open("saved") },
        ...(profile ? [] : [{ key: "reviews", label: t("deliveryApp.me.stats.reviews", "Reviews"), value: rating.count || 0, icon: ReviewsOutlinedIcon, color: "#0288D1", onClick: () => open("reviews") }]),
    ];

    return (
        <Box sx={pagePaddingSx}>
            <Stack spacing={3}>
                {notice && (
                    <Alert severity={notice.severity} onClose={() => setNotice(null)}>
                        {notice.message}
                    </Alert>
                )}
                {profile?.status === "blocked" ? (
                    <Alert severity="error">{t("deliveryApp.me.blockedText", "Your delivery man profile is blocked by the team: clients do not see you. Contact us from Feedback.")}</Alert>
                ) : (
                    hidden && <Alert severity="warning">{t("deliveryApp.me.hiddenText", "Your profile is hidden: clients do not see you and you receive no request.")}</Alert>
                )}

                <ProfileHeaderCard
                    user={account}
                    avatar={<CourierAvatar person={{ ...account, ...(profile?.profileImage ? { profileImage: profile.profileImage } : {}) }} size={112} online={profile?.available} />}
                    badge={profile ? t("deliveryApp.me.badge", "Delivery man · {{city}}", { city: cityName(profile.baseCity, lang) }) : t("deliveryApp.me.noProfile", "No delivery man profile yet")}
                    chips={
                        profile ? (
                            <>
                                <Chip size="small" color={profile.available ? "success" : "default"} label={profile.available ? t("deliveryApp.availableNow", "Available now") : t("deliveryApp.me.notAvailable", "Not available")} sx={{ fontWeight: 700 }} />
                                {hidden && (
                                    <Chip
                                        size="small"
                                        color={profile.status === "blocked" ? "error" : "warning"}
                                        icon={<VisibilityOffOutlinedIcon />}
                                        label={profile.status === "blocked" ? t("deliveryApp.me.blocked", "Blocked by the team") : t("deliveryApp.me.hidden", "Hidden")}
                                    />
                                )}
                                <Chip size="small" variant="outlined" icon={<LocationOnOutlinedIcon />} label={areaLabel(t, profile.serviceArea)} />
                                {vehicleText && <Chip size="small" variant="outlined" icon={<LocalShippingRoundedIcon />} label={vehicleText} />}
                                {profile.companyName && <Chip size="small" variant="outlined" label={profile.companyName} />}
                            </>
                        ) : null
                    }
                    rating={rating.average}
                    totalReviews={rating.count}
                    onRatingClick={() => open("reviews")}
                    actions={
                        profile ? (
                            <>
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/delivery-man/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("deliveryApp.details.edit", "Edit my profile")}
                                </Button>
                                <Button variant="outlined" startIcon={<OpenInNewRoundedIcon />} onClick={() => navigate(`/delivery-man/${profile.id}`)} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("deliveryApp.me.seePublicPage", "See my public page")}
                                </Button>
                                <ShareButton type="courier" id={profile.id} title={[profile.firstName, profile.lastName].filter(Boolean).join(" ")} label={t("share.myPage", "Share my page")} />
                            </>
                        ) : (
                            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/delivery-man/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                {t("deliveryApp.me.publish", "Publish my vehicle")}
                            </Button>
                        )
                    }
                />

                <StatGrid items={stats} />

                <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 360px" }, alignItems: "start" }}>
                    <Stack spacing={3} sx={{ minWidth: 0 }}>
                        <PersonalInfoCard profile={account} />
                        <MySocialLinksCard links={account?.socialLinks} />
                    </Stack>
                    <Stack spacing={2} sx={{ minWidth: 0 }}>
                        {profile ? <CourierSettings profile={profile} onChanged={load} setNotice={setNotice} /> : <NoCourierProfile />}
                    </Stack>
                </Box>

                {profile && <CourierStats />}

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
                        <MyReviewsPanel service="courier" />
                    ) : tab === "portfolio" ? (
                        <PortfolioSection api="/courier/portfolio" mine />
                    ) : (
                        <MyDeliveryList key={tab} kind={tab} />
                    )}
                </Box>
            </Stack>
        </Box>
    );
}
