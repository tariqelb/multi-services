// src/Apps/DailyWorker/MyProfile/MyWorkerPublications.jsx
// /daily-worker/publications — top bar "My publications" in Daily worker,
// same idea as the vehicle and property pages: who I am and my rating,
// counters, then one tab per kind of publication:
//   profile · material · wanted · sent · jobs · portfolio · reviews
// ?tab=<name> opens a tab (e.g. a review notification opens "reviews").

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Badge, Box, Button, Chip, CircularProgress, Paper, Rating, Stack, Tab, Tabs, Typography } from "@mui/material";
import LibraryBooksOutlinedIcon from "@mui/icons-material/LibraryBooksOutlined";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import PhotoLibraryOutlinedIcon from "@mui/icons-material/PhotoLibraryOutlined";
import ReviewsOutlinedIcon from "@mui/icons-material/ReviewsOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";
import AddRoundedIcon from "@mui/icons-material/AddRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PortfolioSection from "../../../Components/Profile/Portfolio/PortfolioSection";
import WorkerAvatar from "../Components/WorkerAvatar";
import MyReviewsPanel from "../../../Components/Reviews/MyReviewsPanel";
import MyMaterials from "../Materials/MyMaterials";
import MyJobRequests from "../Jobs/MyJobRequests";
import { availabilityBadge, cityName, fullName } from "../workerFormat";
import { langOf, tradeName, useWorkerOptions } from "../workerOptions";

const TABS = ["profile", "material", "wanted", "sent", "jobs", "portfolio", "reviews"];

function StatTile({ icon, label, value, onClick, alert }) {
    return (
        <Paper
            variant="outlined"
            onClick={onClick}
            sx={{ p: 2, borderRadius: 3, cursor: "pointer", display: "flex", gap: 1.5, alignItems: "center", minWidth: 0, transition: "border-color .2s", "&:hover": { borderColor: "primary.main" } }}
        >
            <Box sx={{ width: 40, height: 40, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: "tint.EFF6FF", color: "primary.main", flexShrink: 0 }}>{icon}</Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 22, lineHeight: 1.1 }}>
                    {value}
                    {alert ? (
                        <Typography component="span" variant="caption" sx={{ color: "warning.dark", fontWeight: 700, marginInlineStart: 0.75 }}>
                            {alert}
                        </Typography>
                    ) : null}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", lineHeight: 1.3 }}>
                    {label}
                </Typography>
            </Box>
        </Paper>
    );
}

export default function MyWorkerPublications() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "profile";
    const { options } = useWorkerOptions();

    const [data, setData] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/workers/me/publications")
            .then(({ data: response }) => !cancelled && setData(response))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.publications.error", "Unable to load your publications.")));
        return () => {
            cancelled = true;
        };
    }, [t]);

    const open = (value) => setParams(value === "profile" ? {} : { tab: value }, { replace: true });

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

    const { user, profile, rating, counts } = data;
    const name = fullName(user);
    const badge = profile ? availabilityBadge(t, profile.availability, lang) : null;
    const tabs = [
        { value: "profile", icon: <EngineeringOutlinedIcon />, label: t("workersApp.publications.tabs.profile", "Worker profile ({{count}})", { count: counts.offers }) },
        { value: "material", icon: <Badge color="error" badgeContent={counts.pendingOnMaterials} max={99}><HandymanOutlinedIcon /></Badge>, label: t("workersApp.publications.tabs.material", "Material ({{count}})", { count: counts.materials }) },
        { value: "wanted", icon: <Badge color="error" badgeContent={counts.pendingOffers} max={99}><PersonSearchOutlinedIcon /></Badge>, label: t("workersApp.publications.tabs.wanted", "Wanted ads ({{count}})", { count: counts.wanted }) },
        { value: "sent", icon: <ShoppingBagOutlinedIcon />, label: t("workersApp.publications.tabs.sent", "Requests & offers sent ({{count}})", { count: counts.sent }) },
        { value: "jobs", icon: <AssignmentOutlinedIcon />, label: t("workersApp.publications.tabs.jobs", "Job requests ({{count}})", { count: counts.jobRequests }) },
        { value: "portfolio", icon: <PhotoLibraryOutlinedIcon />, label: t("workersApp.publications.tabs.portfolio", "Portfolio ({{count}})", { count: counts.portfolio }) },
        { value: "reviews", icon: <ReviewsOutlinedIcon />, label: t("workersApp.publications.tabs.reviews", "Reviews ({{count}})", { count: counts.reviews }) },
    ];

    return (
        <Box sx={pagePaddingSx}>
            <PageHeader icon={<LibraryBooksOutlinedIcon />} title={t("topbar.myPublication", "My Publication")} subtitle={t("workersApp.publications.subtitle", "Everything you published in Daily worker, and what people say about your work.")} />

            {/* Who I am */}
            <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 4, mt: 2.5 }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2.5} sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}>
                    <Stack direction="row" spacing={2} sx={{ alignItems: "center", minWidth: 0 }}>
                        <WorkerAvatar src={user.profileImage} gender={profile?.gender} name={name} size={80} />
                        <Box sx={{ minWidth: 0 }}>
                            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                                    {name}
                                </Typography>
                                {badge && <Chip size="small" label={badge.label} color={badge.tone} sx={{ fontWeight: 700 }} />}
                                {profile?.status === "hidden" && <Chip size="small" label={t("workersApp.details.hidden", "Hidden")} />}
                            </Stack>
                            {profile && (
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {[profile.trades.map((trade) => tradeName(options, trade, lang)).join(" · "), cityName(profile.baseCity, lang)].filter(Boolean).join(" — ")}
                                </Typography>
                            )}
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mt: 0.5, cursor: "pointer" }} onClick={() => open("reviews")}>
                                <Rating value={rating.averageRating} precision={0.1} readOnly size="small" />
                                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                    {rating.totalReviews ? rating.averageRating.toFixed(1) : ""}
                                </Typography>
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {t("workersApp.reviews.count", "{{count}} reviews", { count: rating.totalReviews })}
                                </Typography>
                            </Stack>
                        </Box>
                    </Stack>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ flexShrink: 0 }}>
                        {profile ? (
                            <>
                                <Button variant="outlined" startIcon={<VisibilityOutlinedIcon />} onClick={() => navigate(`/daily-worker/${profile.id}`)}>
                                    {t("workersApp.publications.seePublic", "See my public page")}
                                </Button>
                                <Button variant="contained" startIcon={<ManageAccountsOutlinedIcon />} onClick={() => navigate("/daily-worker/me")}>
                                    {t("workersApp.publications.manage", "Manage my profile")}
                                </Button>
                            </>
                        ) : (
                            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/publish")}>
                                {t("workersApp.fab.label", "Publish my profile")}
                            </Button>
                        )}
                    </Stack>
                </Stack>
            </Paper>

            {/* Counters */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", xl: "repeat(6, minmax(0, 1fr))" }, gap: 1.5, mt: 2 }}>
                <StatTile icon={<EngineeringOutlinedIcon />} label={t("workersApp.publications.stats.trades", "Trades offered")} value={counts.offers} onClick={() => open("profile")} />
                <StatTile icon={<HandymanOutlinedIcon />} label={t("workersApp.publications.stats.material", "Material listings")} value={counts.materials} alert={counts.pendingOnMaterials ? `+${counts.pendingOnMaterials}` : ""} onClick={() => open("material")} />
                <StatTile icon={<PersonSearchOutlinedIcon />} label={t("workersApp.publications.stats.wanted", "Wanted ads")} value={counts.wanted} alert={counts.pendingOffers ? `+${counts.pendingOffers}` : ""} onClick={() => open("wanted")} />
                <StatTile icon={<AssignmentOutlinedIcon />} label={t("workersApp.publications.stats.jobs", "Job requests")} value={counts.jobRequests} onClick={() => open("jobs")} />
                <StatTile icon={<PhotoLibraryOutlinedIcon />} label={t("workersApp.publications.stats.portfolio", "Portfolio items")} value={counts.portfolio} onClick={() => open("portfolio")} />
                <StatTile icon={<ReviewsOutlinedIcon />} label={t("workersApp.publications.stats.reviews", "Reviews")} value={counts.reviews} onClick={() => open("reviews")} />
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

            {tab === "profile" &&
                (profile ? (
                    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 4 }}>
                        <Typography variant="h6" sx={{ fontWeight: 800 }}>
                            {t("workersApp.publications.myTrades", "My trades")}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                            {t("workersApp.publications.profileHint", "{{count}} visits on your page. Keep your availability up to date to get more calls.", { count: profile.views || 0 })}
                        </Typography>
                        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1, mb: 2.5 }}>
                            {profile.trades.map((trade, index) => (
                                <Chip key={`${trade.trade}-${index}`} icon={<EngineeringOutlinedIcon />} label={tradeName(options, trade, lang)} sx={{ fontWeight: 700 }} />
                            ))}
                        </Stack>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                            <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate("/daily-worker/publish")}>
                                {t("workersApp.details.edit", "Edit my profile")}
                            </Button>
                            <Button variant="outlined" startIcon={<ManageAccountsOutlinedIcon />} onClick={() => navigate("/daily-worker/me")}>
                                {t("workersApp.details.manage", "Manage availability & portfolio")}
                            </Button>
                        </Stack>
                    </Paper>
                ) : (
                    <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 6, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 4 }}>
                        <EngineeringOutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6">{t("workersApp.publications.noProfile", "You have no worker profile yet")}</Typography>
                        <Typography sx={{ color: "text.secondary", maxWidth: 480 }}>
                            {t("workersApp.publications.noProfileHint", "Publish your trades and prices: clients of your city find you, call you and send you jobs.")}
                        </Typography>
                        <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/publish")}>
                            {t("workersApp.fab.label", "Publish my profile")}
                        </Button>
                    </Stack>
                ))}
            {tab === "material" && <MyMaterials embedded section="listings" />}
            {tab === "wanted" && <MyMaterials embedded section="wanted" />}
            {tab === "sent" && <MyMaterials embedded section="sent" />}
            {tab === "jobs" && <MyJobRequests embedded />}
            {tab === "portfolio" &&
                (profile ? (
                    <PortfolioSection api="/workers/portfolio" mine />
                ) : (
                    <Typography sx={{ color: "text.secondary" }}>{t("workersApp.publications.portfolioNeedsProfile", "Publish your worker profile to add photos and videos of your work.")}</Typography>
                ))}
            {tab === "reviews" && <MyReviewsPanel service="workers" />}
        </Box>
    );
}
