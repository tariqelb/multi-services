// src/Components/Account/AccountPage.jsx
//
// /account — "My account" of the main service (top bar on the Overview,
// About, Settings, Notifications and Feedback pages). Not tied to a service:
//   - who I am (photo, name, member since, my rating in every service);
//   - Overview tab: my personal information, then one card per service
//     (what I have there, and its profile / publications pages), my feedback;
//   - Reviews tab (?tab=reviews): what people say about me in every service.
// API: GET /api/account/overview, GET /api/account/reviews.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Avatar, Box, Button, Card, CardContent, Chip, CircularProgress, Divider, LinearProgress, Rating, Stack, Tab, Tabs, Typography } from "@mui/material";
import HomeWorkOutlined from "@mui/icons-material/HomeWorkOutlined";
import DirectionsCarOutlined from "@mui/icons-material/DirectionsCarOutlined";
import EngineeringOutlined from "@mui/icons-material/EngineeringOutlined";
import LocalTaxiOutlined from "@mui/icons-material/LocalTaxiOutlined";
import FeedbackOutlined from "@mui/icons-material/FeedbackOutlined";
import DashboardCustomizeOutlined from "@mui/icons-material/DashboardCustomizeOutlined";
import ReviewsOutlined from "@mui/icons-material/ReviewsOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import NotificationsOutlined from "@mui/icons-material/NotificationsOutlined";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import StarRounded from "@mui/icons-material/StarRounded";
import LocalShippingOutlined from "@mui/icons-material/LocalShippingOutlined";
import BusinessCenterRounded from "@mui/icons-material/BusinessCenterRounded";
import RestaurantRounded from "@mui/icons-material/RestaurantRounded";
import { DeliveryRiderSvgIcon } from "../ui/icons/DeliveryRiderIcon";

import axiosInstance from "../../api/axiosInstance";
import { pagePaddingSx } from "../ui/PageContainer";
import { MySocialLinksCard } from "../Profile/SocialLinks";
import getImageUrl from "../../utils/getImageUrl";
import { PersonalInfoCard, ProfileHeaderCard, StatGrid } from "../Profile/Summary/ProfileSummary";
import { fullNameOf, useMyProfile } from "../Profile/Summary/useMyProfile";
import MySharesPanel from "./MySharesPanel";
import IosShareRounded from "@mui/icons-material/IosShareRounded";

const TABS = ["overview", "reviews", "shares"];

/** Services of the account page: their pages and what to count (keys of /account/overview). */
const ACCOUNT_SERVICES = [
    {
        id: "property",
        icon: HomeWorkOutlined,
        color: "#2563EB",
        titleKey: "account.services.property",
        title: "Property",
        reviewsPath: "/profile?tab=reviews",
        links: [
            { path: "/profile", labelKey: "topbar.myProfile", label: "My Profile" },
            { path: "/mypublication", labelKey: "topbar.myPublication", label: "My Publication" },
            { path: "/saved", labelKey: "topbar.saved", label: "Saved" },
        ],
        counts: (s) => [
            ["account.counts.properties", "Properties", s.properties],
            ["account.counts.roommates", "Roommate ads", s.roommates],
            ["account.counts.establishments", "Hotels & riads", s.establishments],
            ["account.counts.saved", "Saved", s.saved],
            ["account.counts.alerts", "Active alerts", s.activeAlerts],
            ["account.counts.requests", "Requests", s.requests],
        ],
    },
    {
        id: "vehicles",
        icon: DirectionsCarOutlined,
        color: "#EA580C",
        titleKey: "account.services.vehicles",
        title: "Vehicles",
        reviewsPath: "/vehicles/profile?tab=reviews",
        links: [
            { path: "/vehicles/profile", labelKey: "topbar.myProfile", label: "My Profile" },
            { path: "/vehicles/mine", labelKey: "topbar.myPublication", label: "My Publication" },
            { path: "/vehicles/saved", labelKey: "topbar.saved", label: "Saved" },
        ],
        counts: (s) => [
            ["account.counts.cars", "Cars", s.cars],
            ["account.counts.motos", "Motos & bikes", s.motos],
            ["account.counts.parts", "Spare parts", s.parts],
            ["account.counts.saved", "Saved", s.saved],
            ["account.counts.alerts", "Active alerts", s.activeAlerts],
            ["account.counts.requests", "Requests", s.requests],
        ],
    },
    {
        id: "workers",
        icon: EngineeringOutlined,
        color: "#0D9488",
        titleKey: "account.services.workers",
        title: "Daily worker",
        reviewsPath: "/daily-worker/me?tab=reviews",
        links: [
            { path: "/daily-worker/me", labelKey: "topbar.myProfile", label: "My Profile" },
            { path: "/daily-worker/publications", labelKey: "topbar.myPublication", label: "My Publication" },
        ],
        counts: (s) => [
            ["account.counts.trades", "Trades offered", s.offers],
            ["account.counts.materials", "Material listings", s.materials],
            ["account.counts.wanted", "Wanted ads", s.wanted],
            ["account.counts.portfolio", "Portfolio items", (s.portfolioArticles || 0) + (s.portfolioVideos || 0)],
        ],
    },
    {
        id: "driver",
        icon: LocalTaxiOutlined,
        color: "#CA8A04",
        titleKey: "account.services.driver",
        title: "Taxi Driver",
        reviewsPath: "/driver/reviews?tab=mine",
        links: [
            { path: "/driver/me", labelKey: "topbar.myProfile", label: "My Profile" },
            { path: "/driver/publications", labelKey: "topbar.myPublication", label: "My Publication" },
        ],
        counts: (s) => [
            ["account.counts.completedRides", "Rides driven", s.completedRides],
            ["account.counts.sharedTrips", "Shared trips", s.sharedTrips],
            ["account.counts.rideRequests", "Taxi requests", s.rideRequests],
        ],
    },
    {
        id: "transporter",
        icon: LocalShippingOutlined,
        color: "#0891B2",
        titleKey: "account.services.transporter",
        title: "Transporter",
        reviewsPath: "/transporter/me",
        links: [
            { path: "/transporter/me", labelKey: "topbar.myProfile", label: "My Profile" },
            { path: "/transporter/my-requests", labelKey: "transporterApp.nav.myRequests", label: "My transport requests" },
        ],
        counts: (s) => [
            ["account.counts.completedJobs", "Transports done", s.completedJobs],
            ["account.counts.transportRequests", "Transport requests", s.transportRequests],
            ["account.counts.profileViews", "Profile views", s.views],
        ],
    },
    {
        id: "courier",
        icon: DeliveryRiderSvgIcon,
        color: "#DB2777",
        titleKey: "account.services.courier",
        title: "Delivery man",
        reviewsPath: "/delivery-man/me",
        links: [
            { path: "/delivery-man/me", labelKey: "topbar.myProfile", label: "My Profile" },
            { path: "/delivery-man/my-requests", labelKey: "deliveryApp.nav.myRequests", label: "My deliveries" },
        ],
        counts: (s) => [
            ["account.counts.deliveriesDone", "Deliveries done", s.completedJobs],
            ["account.counts.deliveryRequests", "Delivery requests", s.deliveryRequests],
            ["account.counts.profileViews", "Profile views", s.views],
        ],
    },
    {
        id: "company",
        icon: BusinessCenterRounded,
        color: "#7C3AED",
        titleKey: "account.services.company",
        title: "Services & Companies",
        reviewsPath: "/services-companies/me",
        links: [
            { path: "/services-companies/me", labelKey: "companyApp.nav.me", label: "My company" },
            { path: "/services-companies/saved", labelKey: "companyApp.nav.saved", label: "Saved companies" },
        ],
        counts: (s) => [
            ["account.counts.profileViews", "Profile views", s.views],
            ["account.counts.contactClicks", "Contact clicks", s.contactClicks],
            ["account.counts.savedCompanies", "Saved companies", s.savedCompanies],
        ],
    },
    {
        id: "restaurant",
        icon: RestaurantRounded,
        color: "#DC2626",
        titleKey: "account.services.restaurant",
        title: "Snacks & Restaurants",
        reviewsPath: "/restaurants/reviews",
        links: [
            { path: "/restaurants/me", labelKey: "restaurantApp.nav.me", label: "My restaurant" },
            { path: "/restaurants/saved", labelKey: "restaurantApp.nav.saved", label: "Saved restaurants" },
        ],
        counts: (s) => [
            ["account.counts.dishes", "Dishes", s.dishes],
            ["account.counts.profileViews", "Profile views", s.views],
            ["account.counts.restaurantVisits", "Orders confirmed", s.visits],
        ],
    },
];

const cardSx = { borderRadius: 3, border: "1px solid", borderColor: "divider", height: "100%" };

function ServiceCard({ service, stats = {}, reviews }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const Icon = service.icon;
    const counts = service.counts(stats);
    const total = counts.reduce((sum, [, , value]) => sum + (Number(value) || 0), 0);

    return (
        <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: { xs: 2, sm: 2.5 }, display: "flex", flexDirection: "column", height: "100%", "&:last-child": { pb: { xs: 2, sm: 2.5 } } }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2 }}>
                    <Box sx={{ width: 44, height: 44, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: `${service.color}14`, color: service.color, flexShrink: 0 }}>
                        <Icon />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                            {t(service.titleKey, service.title)}
                        </Typography>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", mt: 0.25 }}>
                            <StarRounded sx={{ fontSize: 16, color: reviews?.totalReviews ? "#F59E0B" : "text.disabled" }} />
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                {reviews?.totalReviews
                                    ? `${Number(reviews.averageRating).toFixed(1)} · ${t("publicProfile.reviewCount", { count: reviews.totalReviews })}`
                                    : t("account.noReviewsYet", "No reviews yet")}
                            </Typography>
                        </Stack>
                    </Box>
                </Stack>

                {service.id === "workers" && !stats.hasProfile && (
                    <Alert severity="info" icon={false} sx={{ mb: 1.5, py: 0.25 }}>
                        {t("account.noWorkerProfile", "No worker profile yet: publish your trades to get calls.")}
                    </Alert>
                )}

                <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1, mb: 2 }}>
                    {counts.map(([key, label, value]) => (
                        <Box key={key} sx={{ p: 1.25, borderRadius: 2, bgcolor: "background.default", border: "1px solid", borderColor: "divider", minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 800, fontSize: 18, lineHeight: 1.2 }}>{value || 0}</Typography>
                            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", lineHeight: 1.3 }}>
                                {t(key, label)}
                            </Typography>
                        </Box>
                    ))}
                </Box>

                <Box sx={{ mt: "auto" }}>
                    {!total && service.id !== "workers" && (
                        <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 1 }}>
                            {t("account.nothingYet", "Nothing published here yet.")}
                        </Typography>
                    )}
                    <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1 }}>
                        {service.links.map((link, index) => (
                            <Button
                                key={link.path}
                                size="small"
                                variant={index === 0 ? "contained" : "outlined"}
                                onClick={() => navigate(link.path)}
                                sx={{ textTransform: "none", fontWeight: 700 }}
                            >
                                {t(link.labelKey, link.label)}
                            </Button>
                        ))}
                    </Stack>
                </Box>
            </CardContent>
        </Card>
    );
}

function Distribution({ distribution = {}, total = 0 }) {
    return (
        <Stack spacing={0.5} sx={{ minWidth: { sm: 220 } }}>
            {[5, 4, 3, 2, 1].map((stars) => {
                const count = Number(distribution[stars]) || 0;
                return (
                    <Stack key={stars} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Typography variant="caption" sx={{ width: 22, color: "text.secondary" }}>
                            {stars}★
                        </Typography>
                        <LinearProgress variant="determinate" value={total ? (count / total) * 100 : 0} sx={{ flex: 1, height: 6, borderRadius: 3 }} />
                        <Typography variant="caption" sx={{ width: 24, textAlign: "end", color: "text.secondary" }}>
                            {count}
                        </Typography>
                    </Stack>
                );
            })}
        </Stack>
    );
}

function ReviewItem({ review, locale }) {
    const name = [review.reviewer?.firstName, review.reviewer?.lastName].filter(Boolean).join(" ");
    const date = review.createdAt ? new Date(review.createdAt).toLocaleDateString(locale) : "";
    return (
        <Stack direction="row" spacing={1.5} sx={{ py: 1.5 }}>
            <Avatar src={getImageUrl(review.reviewer?.profileImage) || undefined} sx={{ width: 36, height: 36 }}>
                {name.charAt(0)}
            </Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Stack direction="row" useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                    <Typography variant="body2" dir="auto" sx={{ fontWeight: 700 }}>
                        {name}
                    </Typography>
                    <Rating value={review.rating} readOnly size="small" />
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {date}
                    </Typography>
                </Stack>
                <Typography variant="body2" dir="auto" sx={{ color: "text.secondary", mt: 0.25, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>
                    {review.comment}
                </Typography>
            </Box>
        </Stack>
    );
}

function ReviewsPanel({ data }) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const locale = String(i18n.language).startsWith("ar") ? "ar-MA" : String(i18n.language).startsWith("fr") ? "fr-FR" : "en-GB";

    if (!data) {
        return (
            <Stack sx={{ alignItems: "center", py: 6 }}>
                <CircularProgress />
            </Stack>
        );
    }

    return (
        <Stack spacing={2.5}>
            <Card elevation={0} sx={cardSx}>
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
                        <Typography sx={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>{Number(data.summary.averageRating || 0).toFixed(1)}</Typography>
                        <Box>
                            <Rating value={data.summary.averageRating || 0} precision={0.1} readOnly />
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                {t("account.reviews.overall", "{{count}} reviews in every service", { count: data.summary.totalReviews || 0 })}
                            </Typography>
                        </Box>
                    </Stack>
                </CardContent>
            </Card>

            {ACCOUNT_SERVICES.map((service) => {
                const summary = data.services?.[service.id];
                if (!summary) return null;
                const Icon = service.icon;
                return (
                    <Card key={service.id} elevation={0} sx={cardSx}>
                        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "flex-start" } }}>
                                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                    <Box sx={{ width: 40, height: 40, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: `${service.color}14`, color: service.color }}>
                                        <Icon />
                                    </Box>
                                    <Box>
                                        <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                                            {t(service.titleKey, service.title)}
                                        </Typography>
                                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                                            <Rating value={summary.averageRating || 0} precision={0.1} readOnly size="small" />
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                {Number(summary.averageRating || 0).toFixed(1)}
                                            </Typography>
                                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                                {t("publicProfile.reviewCount", { count: summary.totalReviews || 0 })}
                                            </Typography>
                                        </Stack>
                                    </Box>
                                </Stack>
                                <Distribution distribution={summary.distribution} total={summary.totalReviews} />
                            </Stack>

                            <Divider sx={{ my: 2 }} />

                            {summary.reviews?.length ? (
                                <Stack divider={<Divider flexItem />}>
                                    {summary.reviews.map((review) => (
                                        <ReviewItem key={review.id} review={review} locale={locale} />
                                    ))}
                                </Stack>
                            ) : (
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {t("account.noReviewsYet", "No reviews yet")}
                                </Typography>
                            )}

                            {summary.totalReviews > (summary.reviews?.length || 0) && (
                                <Button endIcon={<ArrowForwardRounded sx={{ "[dir=rtl] &": { transform: "scaleX(-1)" } }} />} onClick={() => navigate(service.reviewsPath)} sx={{ mt: 1.5, textTransform: "none", fontWeight: 700 }}>
                                    {t("account.reviews.seeAll", "See all reviews")}
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                );
            })}
        </Stack>
    );
}

export default function AccountPage() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = TABS.includes(params.get("tab")) ? params.get("tab") : "overview";
    const { profile, loading } = useMyProfile();

    const [overview, setOverview] = useState(null);
    const [reviews, setReviews] = useState(null);
    const [error, setError] = useState("");
    const [shares, setShares] = useState(null);
    const [sharesError, setSharesError] = useState("");

    useEffect(() => {
        let cancelled = false;
        Promise.all([axiosInstance.get("/account/overview"), axiosInstance.get("/account/reviews", { params: { limit: 5 } })])
            .then(([first, second]) => {
                if (cancelled) return;
                setOverview(first.data);
                setReviews(second.data);
            })
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("account.loadError", "Unable to load your account.")));
        return () => {
            cancelled = true;
        };
    }, [t]);

    // Sharing: my listings and pages shared, and visits from the links.
    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get("/s/mine", { params: { lang: String(i18n.resolvedLanguage || i18n.language || "fr").slice(0, 2) } })
            .then((response) => !cancelled && setShares(response.data))
            .catch((requestError) => !cancelled && setSharesError(requestError.response?.data?.message || t("account.loadError", "Unable to load your account.")));
        return () => {
            cancelled = true;
        };
    }, [t, i18n.language, i18n.resolvedLanguage]);

    const open = (value) => setParams(value === "overview" ? {} : { tab: value }, { replace: true });

    if (loading && !profile?.firstName && !profile?.email) {
        return (
            <Box sx={{ ...pagePaddingSx, display: "grid", placeItems: "center", minHeight: "50vh" }}>
                <CircularProgress />
            </Box>
        );
    }

    const services = overview?.services || {};
    const summary = reviews?.summary || { averageRating: 0, totalReviews: 0 };
    const publications =
        (services.property?.properties || 0) +
        (services.property?.roommates || 0) +
        (services.property?.establishments || 0) +
        (services.vehicles?.vehicles || 0) +
        (services.vehicles?.parts || 0) +
        (services.workers?.materials || 0) +
        (services.workers?.wanted || 0);
    const saved = (services.property?.saved || 0) + (services.vehicles?.saved || 0);
    const alerts = (services.property?.activeAlerts || 0) + (services.vehicles?.activeAlerts || 0);
    const active = ACCOUNT_SERVICES.filter((service) => {
        const stats = services[service.id] || {};
        return service.counts(stats).some(([, , value]) => Number(value) > 0) || (service.id === "workers" && stats.hasProfile);
    }).length;

    return (
        <Box sx={pagePaddingSx}>
            <Stack spacing={3}>
                {error && <Alert severity="error">{error}</Alert>}

                <ProfileHeaderCard
                    user={profile}
                    badge={fullNameOf(profile) ? t("account.badge", "MultiServices account") : undefined}
                    chips={profile?.email ? <Chip size="small" variant="outlined" label={profile.email} sx={{ maxWidth: "100%" }} /> : null}
                    rating={summary.averageRating}
                    totalReviews={summary.totalReviews}
                    onRatingClick={() => open("reviews")}
                    actions={
                        <>
                            <Button variant="contained" startIcon={<SettingsOutlined />} onClick={() => navigate("/setting")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                {t("topbar.settings", "Settings")}
                            </Button>
                            <Button variant="outlined" startIcon={<NotificationsOutlined />} onClick={() => navigate("/notificationpage")} sx={{ textTransform: "none", fontWeight: 700 }}>
                                {t("topbar.notification", "Notification")}
                            </Button>
                        </>
                    }
                />

                <StatGrid
                    items={[
                        { key: "services", label: t("account.stats.services", "Services used"), value: active, icon: DashboardCustomizeOutlined, color: "#2563EB" },
                        { key: "publications", label: t("account.stats.publications", "Publications"), value: publications, icon: HomeWorkOutlined, color: "#16A34A" },
                        { key: "saved", label: t("account.stats.saved", "Saved"), value: saved, icon: StarRounded, color: "#F59E0B" },
                        { key: "alerts", label: t("account.stats.alerts", "Active alerts"), value: alerts, icon: NotificationsOutlined, color: "#9333EA" },
                        { key: "reviews", label: t("account.stats.reviews", "Reviews received"), value: summary.totalReviews, icon: ReviewsOutlined, color: "#0288D1", onClick: () => open("reviews") },
                        {
                            key: "feedback",
                            label: t("account.stats.feedback", "Feedback sent"),
                            value: overview?.feedback?.total || 0,
                            note: overview?.feedback?.open ? `${t("account.stats.open", "{{count}} open", { count: overview.feedback.open })}` : "",
                            icon: FeedbackOutlined,
                            color: "#DC2626",
                            onClick: () => navigate("/feedback"),
                        },
                        {
                            key: "shares",
                            label: t("share.mine.stat", "Times shared"),
                            value: shares?.totals?.shares || 0,
                            note: shares?.totals?.opens ? t("share.mine.visitsNote", "{{count}} visits from the links", { count: shares.totals.opens }) : "",
                            icon: IosShareRounded,
                            color: "#7C3AED",
                            onClick: () => open("shares"),
                        },
                    ]}
                />

                <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
                    <Tabs
                        value={tab}
                        onChange={(_event, value) => open(value)}
                        variant="scrollable"
                        allowScrollButtonsMobile
                        sx={{ "& .MuiTab-root": { minHeight: 52, textTransform: "none", fontWeight: 600, fontSize: { xs: 13, sm: 15 } } }}
                    >
                        <Tab value="overview" icon={<DashboardCustomizeOutlined />} iconPosition="start" label={t("account.tabs.overview", "My services")} />
                        <Tab value="reviews" icon={<ReviewsOutlined />} iconPosition="start" label={t("account.tabs.reviews", "My reviews ({{count}})", { count: summary.totalReviews })} />
                        <Tab value="shares" icon={<IosShareRounded />} iconPosition="start" label={t("share.mine.tab", "Sharing")} />
                    </Tabs>
                </Box>

                {tab === "overview" ? (
                    <Stack spacing={3}>
                        {!overview && !error ? (
                            <Stack sx={{ alignItems: "center", py: 4 }}>
                                <CircularProgress />
                            </Stack>
                        ) : (
                            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))", xl: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
                                {ACCOUNT_SERVICES.map((service) => (
                                    <ServiceCard key={service.id} service={service} stats={services[service.id]} reviews={reviews?.services?.[service.id]} />
                                ))}
                            </Box>
                        )}
                        <PersonalInfoCard profile={profile} />
                        <MySocialLinksCard links={profile?.socialLinks} />
                    </Stack>
                ) : tab === "shares" ? (
                    <MySharesPanel data={shares} error={sharesError} />
                ) : (
                    <ReviewsPanel data={reviews} />
                )}
            </Stack>
        </Box>
    );
}
