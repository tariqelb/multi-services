// src/Apps/Transporter/Profile/MyTransporterPage.jsx
//
// /transporter/me — my profile in Transporter, the same page as the property,
// vehicle, Daily worker and Taxi driver "My profile":
//   - header: photo, name, my city and vehicle, available / hidden, my rating;
//   - counters (a click opens the tab or the page);
//   - my personal information and social media (the account, same everywhere);
//   - what is special to transporters: available now, request alerts (a summary,
//     the settings are in Settings), hide, delete;
//   - my activity (earnings, jobs);
//   - tabs: jobs I do · my transport requests · saved transporters · reviews ·
//     portfolio (articles and videos of my moves, shared PortfolioSection)
//     (?tab=<name> opens one).
// Without a transporter profile the page still shows my account, my requests
// and saved transporters, with a "Publish my vehicle" call.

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
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { MySocialLinksCard } from "../../../Components/Profile/SocialLinks";
import { PersonalInfoCard, ProfileHeaderCard, StatGrid } from "../../../Components/Profile/Summary/ProfileSummary";
import { useMyProfile } from "../../../Components/Profile/Summary/useMyProfile";
import TransporterAvatar from "../Components/TransporterAvatar";
import TransporterAlertsSummary from "../Components/TransporterAlertsSummary";
import TransporterCard from "../Components/TransporterCard";
import RequestListItem from "../Components/RequestListItem";
import MyReviewsPanel from "../../../Components/Reviews/MyReviewsPanel";
import PortfolioSection from "../../../Components/Profile/Portfolio/PortfolioSection";
import TransporterStats from "./TransporterStats";
import { areaLabel, cityName, kg, langOf, vehicleLabel } from "../transporterFormat";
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

/** Jobs I do (in progress first, then history), my requests, or my saved transporters. */
function MyTransportList({ kind }) {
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
                        axiosInstance.get("/transporter/jobs", { params: { tab: "current" } }),
                        axiosInstance.get("/transporter/jobs", { params: { tab: "history" } }),
                    ]);
                    list = [...(current.data.jobs || []), ...(history.data.jobs || [])];
                } else if (kind === "requests") {
                    list = (await axiosInstance.get("/transporter/requests/mine")).data.requests || [];
                } else {
                    list = (await axiosInstance.get("/transporter/transporters", { params: { saved: "true", limit: 48 } })).data.transporters || [];
                }
                if (!cancelled) setItems(list);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("transporterApp.me.actionFailed", "Something went wrong, try again."));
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
                    text={t("transporterApp.saved.emptyHint", "Tap the bookmark of a transporter to keep him here.")}
                    action={<Button variant="contained" onClick={() => navigate("/transporter")}>{t("transporterApp.saved.browse", "Find a transporter")}</Button>}
                />
            );
        }
        return (
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" } }}>
                {items.map((transporter) => (
                    <TransporterCard
                        key={transporter.id}
                        transporter={transporter}
                        onClick={() => navigate(`/transporter/${transporter.id}`)}
                        onSavedChange={(saved) => !saved && setItems((current) => current.filter((item) => item.id !== transporter.id))}
                    />
                ))}
            </Box>
        );
    }

    if (!items.length) {
        return kind === "jobs" ? (
            <Empty
                text={t("transporterApp.jobs.empty", "No job here yet.")}
                action={<Button variant="contained" startIcon={<CampaignOutlinedIcon />} onClick={() => navigate("/transporter/board")}>{t("transporterApp.nav.board", "Requests for me")}</Button>}
            />
        ) : (
            <Empty
                text={t("transporterApp.myRequests.empty", "Nothing here.")}
                action={<Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/transporter/request")}>{t("transporterApp.myRequests.new", "New request")}</Button>}
            />
        );
    }
    return (
        <Stack spacing={1.25}>
            {items.map((request) => (
                <RequestListItem key={request.id} request={request} onClick={() => navigate(`/transporter/requests/${request.id}`)} />
            ))}
        </Stack>
    );
}

/** Available now, request alerts, hide, delete: what only a transporter profile has. */
function TransporterSettings({ profile, onChanged, setNotice, summaryCounts = {} }) {
    const { t, i18n } = useTranslation();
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
            setNotice({ severity: "error", message: requestError.response?.data?.message || t("transporterApp.me.actionFailed", "Something went wrong, try again.") });
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Panel sx={{ bgcolor: profile.available ? "tint.F0FDF4" : undefined, borderColor: profile.available ? "#86EFAC" : undefined }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {profile.available ? t("transporterApp.board.availableTitle", "You are available") : t("transporterApp.board.notAvailableTitle", "You are not marked as available")}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                    {t("transporterApp.board.matching", "Requests from {{city}} for up to {{weight}}.", { city: cityName(profile.baseCity, lang), weight: kg(t, profile.vehicle?.capacityKg, lang) })}
                </Typography>
                <FormControlLabel
                    disabled={busy || hidden}
                    control={<Switch color="success" checked={Boolean(profile.available)} onChange={(event) => run(() => axiosInstance.patch("/transporter/me/available", { available: event.target.checked }))} />}
                    label={<Typography sx={{ fontWeight: 700 }}>{t("transporterApp.availableNow", "Available now")}</Typography>}
                />
                <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1.5 }}>
                    {t("transporterApp.me.availableHint", "Clients see you first. It turns off by itself after 12 hours.")}
                </Typography>
                <Button fullWidth variant="contained" color={profile.available ? "success" : "primary"} startIcon={<CampaignOutlinedIcon />} onClick={() => navigate("/transporter/board")}>
                    {t("transporterApp.nav.board", "Requests for me")}
                </Button>
            </Panel>

            <Panel>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
                    <SwapHorizRoundedIcon sx={{ color: "#CA8A04" }} />
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>{t("transporterApp.nav.myTrips", "My return trips")}</Typography>
                </Stack>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                    {t("transporterApp.trips.meHint", "Coming back empty? Post the date and the free space: clients going that way book it.")}
                </Typography>
                <Stack spacing={1}>
                    <Button fullWidth variant="contained" startIcon={<AddRoadRoundedIcon />} disabled={hidden} onClick={() => navigate("/transporter/trips/new")}>
                        {t("transporterApp.trips.post", "Post a return trip")}
                    </Button>
                    <Button fullWidth variant="outlined" onClick={() => navigate("/transporter/my-trips")}>
                        {t("transporterApp.trips.mineButton", "My trips ({{count}}) · {{pending}} booking(s) to answer", { count: summaryCounts.trips || 0, pending: summaryCounts.receivedBookings || 0 })}
                    </Button>
                </Stack>
            </Panel>

            <TransporterAlertsSummary alerts={profile.alerts} stacked />

            <Panel>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                    {t("transporterApp.me.manage", "Transporter profile")}
                </Typography>
                <Stack spacing={1}>
                    {!blocked && (
                        <Button
                            variant="outlined"
                            startIcon={hidden ? <VisibilityOutlinedIcon /> : <VisibilityOffOutlinedIcon />}
                            disabled={busy}
                            onClick={() =>
                                run(
                                    () => axiosInstance.patch("/transporter/me/visibility", { status: hidden ? "active" : "hidden" }),
                                    hidden ? t("transporterApp.me.shownNotice", "Your profile is visible again.") : t("transporterApp.me.hiddenText", "Your profile is hidden: clients do not see you and you receive no request.")
                                )
                            }
                        >
                            {hidden ? t("transporterApp.me.show", "Show my profile") : t("transporterApp.me.hide", "Hide my profile")}
                        </Button>
                    )}
                    <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={busy} onClick={() => setConfirmDelete(true)}>
                        {t("transporterApp.me.deleteProfile", "Delete my transporter profile")}
                    </Button>
                </Stack>
            </Panel>

            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 800 }}>{t("transporterApp.me.deleteTitle", "Delete my transporter profile?")}</DialogTitle>
                <DialogContent>
                    <Typography sx={{ color: "text.secondary" }}>
                        {t("transporterApp.me.deleteText", "Clients will no longer see you and your pending prices are withdrawn. Your past jobs and ratings stay.")}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)}>{t("transporterApp.actions.keep", "Keep it")}</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            setConfirmDelete(false);
                            run(() => axiosInstance.delete("/transporter/me"), t("transporterApp.me.deleted", "Your transporter profile is deleted."));
                        }}
                    >
                        {t("transporterApp.me.delete", "Delete")}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}

function NoTransporterProfile() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 5, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3 }}>
            <LocalShippingRoundedIcon sx={{ fontSize: 52, color: "#0891B2" }} />
            <Typography variant="h6" sx={{ fontWeight: 800 }}>{t("transporterApp.me.noProfileTitle", "You have a tricycle, a van or a truck?")}</Typography>
            <Typography sx={{ color: "text.secondary", maxWidth: 520 }}>
                {t("transporterApp.me.noProfileText", "Publish your vehicle: clients of your city find you, and you receive their transport requests to send your price. Free.")}
            </Typography>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/transporter/publish")}>
                {t("transporterApp.me.publish", "Publish my vehicle")}
            </Button>
        </Stack>
    );
}

export default function MyTransporterPage() {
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
        const [mine, counts] = await Promise.allSettled([axiosInstance.get("/transporter/me"), axiosInstance.get("/transporter/me/summary")]);
        if (mine.status === "fulfilled") setProfile(mine.value.data.profile || null);
        else setNotice({ severity: "error", message: mine.reason?.response?.data?.message || t("transporterApp.me.loadFailed", "Unable to load your transporter space.") });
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
        ...(profile ? [{ value: "jobs", icon: <WorkHistoryOutlinedIcon />, label: t("transporterApp.me.tabs.jobs", "Jobs I do ({{count}})", { count: (counts.jobs || 0) + (counts.activeJobs || 0) }) }] : []),
        { value: "requests", icon: <AssignmentOutlinedIcon />, label: t("transporterApp.me.tabs.requests", "My transport requests ({{count}})", { count: counts.requests || 0 }) },
        { value: "saved", icon: <BookmarksOutlinedIcon />, label: t("transporterApp.me.tabs.saved", "Saved transporters ({{count}})", { count: counts.saved || 0 }) },
        { value: "reviews", icon: <ReviewsOutlinedIcon />, label: t("transporterApp.me.tabs.reviews", "Reviews ({{count}})", { count: rating.count || 0 }) },
        ...(profile ? [{ value: "portfolio", icon: <PhotoLibraryOutlinedIcon />, label: t("transporterApp.me.tabs.portfolio", "Portfolio") }] : []),
    ];

    const stats = [
        ...(profile
            ? [
                  { key: "jobs", label: t("transporterApp.me.jobsDone", "Jobs delivered"), value: counts.jobs || 0, icon: TaskAltRoundedIcon, color: "#0891B2", onClick: () => open("jobs") },
                  { key: "active", label: t("transporterApp.me.activeJobs", "Jobs in progress"), value: counts.activeJobs || 0, icon: WorkHistoryOutlinedIcon, color: "#CA8A04", onClick: () => open("jobs") },
                  { key: "offers", label: t("transporterApp.me.pendingOffers", "My prices waiting"), value: counts.pendingOffers || 0, icon: CampaignOutlinedIcon, color: "#9333EA", onClick: () => navigate("/transporter/board") },
                  { key: "views", label: t("transporterApp.me.stats.views", "Visits on my page"), value: counts.views || 0, icon: VisibilityOutlinedIcon, color: "#16A34A" },
                  {
                      key: "trips",
                      label: t("transporterApp.nav.myTrips", "My return trips"),
                      value: counts.trips || 0,
                      note: counts.receivedBookings ? t("transporterApp.trips.toAnswer", "{{count}} booking(s) to answer", { count: counts.receivedBookings }) : "",
                      icon: SwapHorizRoundedIcon,
                      color: "#CA8A04",
                      onClick: () => navigate("/transporter/my-trips"),
                  },
              ]
            : []),
        {
            key: "requests",
            label: t("transporterApp.me.myRequests", "My transport requests"),
            value: counts.requests || 0,
            note: counts.openRequests ? t("transporterApp.me.stats.open", "{{count}} waiting for prices", { count: counts.openRequests }) : "",
            icon: AssignmentOutlinedIcon,
            color: "#2563EB",
            onClick: () => open("requests"),
        },
        { key: "saved", label: t("transporterApp.me.saved", "Saved transporters"), value: counts.saved || 0, icon: BookmarksOutlinedIcon, color: "#E11D48", onClick: () => open("saved") },
        { key: "bookings", label: t("transporterApp.nav.bookings", "My bookings"), value: counts.myBookings || 0, icon: ConfirmationNumberOutlinedIcon, color: "#0D9488", onClick: () => navigate("/transporter/bookings") },
        ...(profile ? [] : [{ key: "reviews", label: t("transporterApp.me.stats.reviews", "Reviews"), value: rating.count || 0, icon: ReviewsOutlinedIcon, color: "#0288D1", onClick: () => open("reviews") }]),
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
                    <Alert severity="error">{t("transporterApp.me.blockedText", "Your transporter profile is blocked by the team: clients do not see you. Contact us from Feedback.")}</Alert>
                ) : (
                    hidden && <Alert severity="warning">{t("transporterApp.me.hiddenText", "Your profile is hidden: clients do not see you and you receive no request.")}</Alert>
                )}

                <ProfileHeaderCard
                    user={account}
                    avatar={<TransporterAvatar person={{ ...account, ...(profile?.profileImage ? { profileImage: profile.profileImage } : {}) }} size={112} online={profile?.available} />}
                    badge={profile ? t("transporterApp.me.badge", "Transporter · {{city}}", { city: cityName(profile.baseCity, lang) }) : t("transporterApp.me.noProfile", "No transporter profile yet")}
                    chips={
                        profile ? (
                            <>
                                <Chip size="small" color={profile.available ? "success" : "default"} label={profile.available ? t("transporterApp.availableNow", "Available now") : t("transporterApp.me.notAvailable", "Not available")} sx={{ fontWeight: 700 }} />
                                {hidden && (
                                    <Chip
                                        size="small"
                                        color={profile.status === "blocked" ? "error" : "warning"}
                                        icon={<VisibilityOffOutlinedIcon />}
                                        label={profile.status === "blocked" ? t("transporterApp.me.blocked", "Blocked by the team") : t("transporterApp.me.hidden", "Hidden")}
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
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/transporter/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("transporterApp.details.edit", "Edit my profile")}
                                </Button>
                                <Button variant="outlined" startIcon={<OpenInNewRoundedIcon />} onClick={() => navigate(`/transporter/${profile.id}`)} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("transporterApp.me.seePublicPage", "See my public page")}
                                </Button>
                                <ShareButton type="transporter" id={profile.id} title={[profile.firstName, profile.lastName].filter(Boolean).join(" ")} label={t("share.myPage", "Share my page")} />
                            </>
                        ) : (
                            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/transporter/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                {t("transporterApp.me.publish", "Publish my vehicle")}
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
                        {profile ? <TransporterSettings summaryCounts={counts} profile={profile} onChanged={load} setNotice={setNotice} /> : <NoTransporterProfile />}
                    </Stack>
                </Box>

                {profile && <TransporterStats />}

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
                        <MyReviewsPanel service="transporter" />
                    ) : tab === "portfolio" ? (
                        <PortfolioSection api="/transporter/portfolio" mine />
                    ) : (
                        <MyTransportList key={tab} kind={tab} />
                    )}
                </Box>
            </Stack>
        </Box>
    );
}
