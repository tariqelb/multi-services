// src/Apps/DailyWorker/MyProfile/MyWorkerProfile.jsx
//
// /daily-worker/me — my profile in Daily worker, the same page as the
// property and vehicle "My profile":
//   - header: photo, name, my trades, availability, my rating (Daily worker);
//   - counters (a click opens the tab);
//   - my personal information and social media (the account, same everywhere);
//   - what is special to workers: job alerts, availability, online / hidden,
//     delete my worker profile;
//   - tabs: trades & prices · material · wanted ads · requests & offers sent ·
//     job requests · portfolio · reviews   (?tab=<name> opens one).
// Without a worker profile the page still shows my account, my material and
// my requests, with a "Publish my profile" call.

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Badge,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogContentText,
    DialogTitle,
    Divider,
    Paper,
    Stack,
    Tab,
    Tabs,
    TextField,
    Typography,
} from "@mui/material";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { useFlashState } from "../../../Components/navigation/navHistory";
import PortfolioSection from "../../../Components/Profile/Portfolio/PortfolioSection";
import { MySocialLinksCard } from "../../../Components/Profile/SocialLinks";
import { PersonalInfoCard, ProfileHeaderCard, StatGrid } from "../../../Components/Profile/Summary/ProfileSummary";
import { fullNameOf, useMyProfile } from "../../../Components/Profile/Summary/useMyProfile";
import WorkerAvatar from "../Components/WorkerAvatar";
import MyReviewsPanel from "../../../Components/Reviews/MyReviewsPanel";
import MyMaterials from "../Materials/MyMaterials";
import MyJobRequests from "../Jobs/MyJobRequests";
import JobAlertsPanel from "./JobAlertsPanel";
import { langOf, tradeName, useWorkerOptions } from "../workerOptions";
import { availabilityBadge, coverageText, priceText } from "../workerFormat";
import ShareButton from "../../../Components/Share/ShareButton";

const TABS = ["trades", "material", "wanted", "sent", "jobs", "portfolio", "reviews"];

const tomorrow = () => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return date.toISOString().slice(0, 10);
};

function Panel({ children, sx }) {
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 2.5, ...sx }}>
            {children}
        </Paper>
    );
}

/** Availability, online / hidden, delete: what only a worker profile has. */
function WorkerSettings({ profile, setProfile, setNotice }) {
    const { t } = useTranslation();
    const [busyUntil, setBusyUntil] = useState(tomorrow());
    const [working, setWorking] = useState("");
    const [confirmDelete, setConfirmDelete] = useState(false);
    const hidden = profile.status === "hidden";

    const run = async (key, request, onDone) => {
        setWorking(key);
        try {
            const { data } = await request();
            onDone(data);
        } catch (requestError) {
            setNotice({ severity: "error", message: requestError.response?.data?.message || t("workersApp.mine.actionError", "Something went wrong. Try again.") });
        } finally {
            setWorking("");
        }
    };

    const setAvailability = (status) =>
        run(
            status,
            () => axiosInstance.patch("/workers/me/availability", status === "busy" ? { status, busyUntil } : { status }),
            (data) => {
                setProfile((current) => ({ ...current, availability: data.availability }));
                setNotice({ severity: "success", message: t("workersApp.mine.availabilitySaved", "Availability updated.") });
            }
        );

    const toggleVisibility = () =>
        run(
            "visibility",
            () => axiosInstance.patch("/workers/me/visibility", { status: hidden ? "active" : "hidden" }),
            (data) => {
                setProfile((current) => ({ ...current, status: data.status }));
                setNotice({
                    severity: "success",
                    message: data.status === "hidden" ? t("workersApp.mine.hiddenNotice", "Your profile is hidden from clients.") : t("workersApp.mine.onlineNotice", "Your profile is online again."),
                });
            }
        );

    const deleteProfile = () =>
        run(
            "delete",
            () => axiosInstance.delete("/workers/me"),
            () => {
                setConfirmDelete(false);
                setProfile(null);
                setNotice({ severity: "success", message: t("workersApp.mine.deleted", "Your worker profile is deleted.") });
            }
        );

    return (
        <>
            <Panel>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    {t("workersApp.mine.availabilityTitle", "Availability")}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                    {t("workersApp.mine.availabilityHint", "Clients filter on \"Available now\". Tell them when you are busy.")}
                </Typography>
                <Stack spacing={1.25}>
                    <Button variant={profile.availability?.availableNow ? "contained" : "outlined"} color="success" disabled={Boolean(working)} onClick={() => setAvailability("available")}>
                        {working === "available" ? <CircularProgress size={18} color="inherit" /> : t("workersApp.mine.setAvailable", "I am available")}
                    </Button>
                    <Stack direction="row" spacing={1}>
                        <TextField
                            type="date"
                            size="small"
                            label={t("workersApp.mine.busyUntil", "Busy until")}
                            value={busyUntil}
                            onChange={(event) => setBusyUntil(event.target.value)}
                            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: tomorrow() } }}
                            sx={{ flex: 1 }}
                        />
                        <Button variant="outlined" color="warning" disabled={Boolean(working) || !busyUntil} onClick={() => setAvailability("busy")}>
                            {working === "busy" ? <CircularProgress size={18} color="inherit" /> : t("workersApp.mine.setBusy", "Set busy")}
                        </Button>
                    </Stack>
                </Stack>
            </Panel>

            <JobAlertsPanel value={profile.jobAlerts} onChange={(jobAlerts) => setProfile((current) => ({ ...current, jobAlerts }))} />

            <Panel>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                    {t("workersApp.mine.manageTitle", "Profile")}
                </Typography>
                <Stack spacing={1}>
                    <Button variant="outlined" startIcon={hidden ? <VisibilityOutlinedIcon /> : <VisibilityOffOutlinedIcon />} disabled={Boolean(working)} onClick={toggleVisibility}>
                        {hidden ? t("workersApp.mine.show", "Put my profile online") : t("workersApp.mine.hide", "Hide my profile")}
                    </Button>
                    <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={Boolean(working)} onClick={() => setConfirmDelete(true)}>
                        {t("workersApp.mine.delete", "Delete my worker profile")}
                    </Button>
                </Stack>
            </Panel>

            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
                <DialogTitle>{t("workersApp.mine.deleteTitle", "Delete your worker profile?")}</DialogTitle>
                <DialogContent>
                    <DialogContentText>
                        {t("workersApp.mine.deleteText", "Your trades and your portfolio (photos and videos) will be deleted. This cannot be undone.")}
                    </DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)}>{t("workersApp.mine.cancel", "Cancel")}</Button>
                    <Button color="error" variant="contained" onClick={deleteProfile} disabled={working === "delete"}>
                        {t("workersApp.mine.confirmDelete", "Delete")}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}

function NoWorkerProfile() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 5, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3 }}>
            <EngineeringOutlinedIcon sx={{ fontSize: 52, color: "primary.main" }} />
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
                {t("workersApp.mine.emptyTitle", "You have no worker profile yet")}
            </Typography>
            <Typography sx={{ color: "text.secondary", maxWidth: 520 }}>
                {t("workersApp.mine.emptyText", "Publish your trades, your cities and your prices, and let clients call you directly.")}
            </Typography>
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/publish")}>
                {t("workersApp.fab.label", "Publish my profile")}
            </Button>
        </Stack>
    );
}

export default function MyWorkerProfile() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const flash = useFlashState();
    const { options } = useWorkerOptions();
    const { profile: account, loading: accountLoading } = useMyProfile();
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "trades";

    const [profile, setProfile] = useState(null);
    const [summary, setSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState(
        flash?.published
            ? { severity: "success", message: t("workersApp.mine.published", "Your worker profile is published. Add photos of your work below.") }
            : flash?.updated
              ? { severity: "success", message: t("workersApp.form.saved", "Your changes are saved.") }
              : null
    );

    const loadSummary = useCallback(
        () =>
            axiosInstance
                .get("/workers/me/publications")
                .then(({ data }) => setSummary(data))
                .catch(() => {}),
        []
    );

    useEffect(() => {
        let cancelled = false;
        Promise.allSettled([axiosInstance.get("/workers/me"), axiosInstance.get("/workers/me/publications")]).then(([mine, publications]) => {
            if (cancelled) return;
            if (mine.status === "fulfilled") setProfile(mine.value.data.profile || null);
            else setError(mine.reason?.response?.data?.message || t("workersApp.form.loadError", "Unable to load your worker profile."));
            if (publications.status === "fulfilled") setSummary(publications.value.data);
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [t]);

    // Deleting the worker profile changes the counters.
    const updateProfile = useCallback(
        (next) => {
            setProfile((current) => {
                const value = typeof next === "function" ? next(current) : next;
                if (!value) loadSummary();
                return value;
            });
        },
        [loadSummary]
    );

    const open = (value) => setParams(value === "trades" ? {} : { tab: value }, { replace: true });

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
    const badge = profile ? availabilityBadge(t, profile.availability, lang) : null;
    const hidden = profile?.status === "hidden";
    const trades = profile ? profile.offers.map((offer) => tradeName(options, offer, lang)).filter(Boolean) : [];

    const tabs = [
        { value: "trades", icon: <EngineeringOutlinedIcon />, label: t("workersApp.profile.tabs.trades", "Trades & prices ({{count}})", { count: profile?.offers?.length || 0 }) },
        { value: "material", icon: <Badge color="error" badgeContent={counts.pendingOnMaterials} max={99}><HandymanOutlinedIcon /></Badge>, label: t("workersApp.publications.tabs.material", "Material ({{count}})", { count: counts.materials || 0 }) },
        { value: "wanted", icon: <Badge color="error" badgeContent={counts.pendingOffers} max={99}><PersonSearchOutlinedIcon /></Badge>, label: t("workersApp.publications.tabs.wanted", "Wanted ads ({{count}})", { count: counts.wanted || 0 }) },
        { value: "sent", icon: <ShoppingBagOutlinedIcon />, label: t("workersApp.publications.tabs.sent", "Requests & offers sent ({{count}})", { count: counts.sent || 0 }) },
        { value: "jobs", icon: <AssignmentOutlinedIcon />, label: t("workersApp.publications.tabs.jobs", "Job requests ({{count}})", { count: counts.jobRequests || 0 }) },
        { value: "portfolio", icon: <PhotoLibraryOutlinedIcon />, label: t("workersApp.publications.tabs.portfolio", "Portfolio ({{count}})", { count: counts.portfolio || 0 }) },
        { value: "reviews", icon: <ReviewsOutlinedIcon />, label: t("workersApp.publications.tabs.reviews", "Reviews ({{count}})", { count: rating.totalReviews || 0 }) },
    ];

    return (
        <Box sx={pagePaddingSx}>
            <Stack spacing={3}>
                {error && <Alert severity="error">{error}</Alert>}
                {notice && (
                    <Alert severity={notice.severity} onClose={() => setNotice(null)}>
                        {notice.message}
                    </Alert>
                )}
                {hidden && <Alert severity="warning">{t("workersApp.mine.hiddenBanner", "Your profile is hidden: clients cannot find it.")}</Alert>}

                <ProfileHeaderCard
                    user={user}
                    avatar={<WorkerAvatar src={user.profileImage} gender={profile?.gender} name={fullNameOf(user)} size={112} />}
                    badge={trades.length ? trades.slice(0, 3).join(" · ") : t("workersApp.profile.noTrades", "No worker profile yet")}
                    chips={
                        profile ? (
                            <>
                                <Chip size="small" label={badge.label} color={badge.tone} sx={{ fontWeight: 700 }} />
                                <Chip
                                    size="small"
                                    variant="outlined"
                                    icon={hidden ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                                    label={hidden ? t("workersApp.details.hidden", "Hidden") : t("workersApp.mine.online", "Online")}
                                />
                                <Chip size="small" variant="outlined" icon={<LocationOnOutlinedIcon />} label={coverageText(t, profile, lang, 3)} sx={{ maxWidth: "100%" }} />
                            </>
                        ) : null
                    }
                    rating={rating.averageRating}
                    totalReviews={rating.totalReviews}
                    onRatingClick={() => open("reviews")}
                    actions={
                        profile ? (
                            <>
                                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/daily-worker/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("workersApp.details.edit", "Edit my profile")}
                                </Button>
                                <Button variant="outlined" startIcon={<OpenInNewRoundedIcon />} onClick={() => navigate(`/daily-worker/${profile.id}`)} sx={{ textTransform: "none", fontWeight: 700 }}>
                                    {t("workersApp.mine.viewPublic", "See my public page")}
                                </Button>
                                <ShareButton type="worker" id={profile.id} title={[profile.firstName, profile.lastName].filter(Boolean).join(" ")} label={t("share.myPage", "Share my page")} />
                            </>
                        ) : (
                            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/publish")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                {t("workersApp.fab.label", "Publish my profile")}
                            </Button>
                        )
                    }
                />

                <StatGrid
                    items={[
                        { key: "trades", label: t("workersApp.publications.stats.trades", "Trades offered"), value: profile?.offers?.length || 0, icon: EngineeringOutlinedIcon, color: "#2563EB", onClick: () => open("trades") },
                        { key: "views", label: t("workersApp.profile.stats.views", "Visits on my page"), value: profile?.views || 0, icon: VisibilityOutlinedIcon, color: "#16A34A" },
                        {
                            key: "material",
                            label: t("workersApp.publications.stats.material", "Material listings"),
                            value: counts.materials || 0,
                            note: counts.pendingOnMaterials ? `+${counts.pendingOnMaterials}` : "",
                            icon: HandymanOutlinedIcon,
                            color: "#EA580C",
                            onClick: () => open("material"),
                        },
                        { key: "jobs", label: t("workersApp.publications.stats.jobs", "Job requests"), value: counts.jobRequests || 0, icon: AssignmentOutlinedIcon, color: "#9333EA", onClick: () => open("jobs") },
                        { key: "portfolio", label: t("workersApp.publications.stats.portfolio", "Portfolio items"), value: counts.portfolio || 0, icon: PhotoLibraryOutlinedIcon, color: "#0D9488", onClick: () => open("portfolio") },
                        { key: "reviews", label: t("workersApp.publications.stats.reviews", "Reviews"), value: rating.totalReviews || 0, icon: ReviewsOutlinedIcon, color: "#0288D1", onClick: () => open("reviews") },
                    ]}
                />

                <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 360px" }, alignItems: "start" }}>
                    <Stack spacing={3} sx={{ minWidth: 0 }}>
                        <PersonalInfoCard profile={account} />
                        <MySocialLinksCard links={account?.socialLinks} />
                    </Stack>
                    <Stack spacing={2} sx={{ minWidth: 0 }}>
                        {profile ? <WorkerSettings profile={profile} setProfile={updateProfile} setNotice={setNotice} /> : <NoWorkerProfile />}
                    </Stack>
                </Box>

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
                    {tab === "trades" &&
                        (profile ? (
                            <Panel>
                                <Stack divider={<Divider flexItem />} spacing={1.25}>
                                    {profile.offers.map((offer) => (
                                        <Stack key={offer.id} direction="row" sx={{ justifyContent: "space-between", gap: 2, alignItems: "center" }}>
                                            <Typography sx={{ fontWeight: 700 }}>{tradeName(options, offer, lang)}</Typography>
                                            <Typography sx={{ color: "primary.main", fontWeight: 700, textAlign: "end" }}>{priceText(t, offer, lang)}</Typography>
                                        </Stack>
                                    ))}
                                </Stack>
                                <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
                                    {coverageText(t, profile, lang, 8)}
                                </Typography>
                            </Panel>
                        ) : (
                            <NoWorkerProfile />
                        ))}
                    {tab === "material" && <MyMaterials embedded section="listings" />}
                    {tab === "wanted" && <MyMaterials embedded section="wanted" />}
                    {tab === "sent" && <MyMaterials embedded section="sent" />}
                    {tab === "jobs" && <MyJobRequests embedded />}
                    {tab === "portfolio" &&
                        (profile ? (
                            <Panel>
                                <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                                    {t("workersApp.mine.portfolioHint", "Show finished jobs: before / after photos, or a YouTube video. Clients trust what they can see.")}
                                </Typography>
                                <PortfolioSection api="/workers/portfolio" mine />
                            </Panel>
                        ) : (
                            <Typography sx={{ color: "text.secondary" }}>
                                {t("workersApp.publications.portfolioNeedsProfile", "Publish your worker profile to add photos and videos of your work.")}
                            </Typography>
                        ))}
                    {tab === "reviews" && <MyReviewsPanel service="workers" />}
                </Box>
            </Stack>
        </Box>
    );
}
