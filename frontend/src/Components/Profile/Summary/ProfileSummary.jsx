// src/Components/Profile/Summary/ProfileSummary.jsx
//
// Pieces of a "My profile" page shared by the services that do not have
// their own yet (My account, Daily worker > My profile). Same design as the
// property and vehicle profile pages:
//   useMyProfile()      the signed-in user (redux profile, loaded once) — useMyProfile.js
//   ProfileHeaderCard   avatar, name, badge, chips, bio, member since, rating
//   StatGrid            counters (click opens a tab)
//   PersonalInfoCard    name, email, phone, address, bio (edit in Settings)

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Avatar, Box, Button, Card, CardContent, Chip, Grid, Rating, Stack, Typography } from "@mui/material";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import RateReviewOutlined from "@mui/icons-material/RateReviewOutlined";
import PersonOutline from "@mui/icons-material/PersonOutlined";
import EmailOutlined from "@mui/icons-material/EmailOutlined";
import PhoneOutlined from "@mui/icons-material/PhoneOutlined";
import LocationOnOutlined from "@mui/icons-material/LocationOnOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";

import getImageUrl from "../../../utils/getImageUrl";
import { fullNameOf } from "./useMyProfile";

const cardSx = { borderRadius: 3, border: "1px solid", borderColor: "divider" };

function memberSince(date, language) {
    if (!date) return "";
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) return "";
    const locale = String(language).startsWith("ar") ? "ar-MA" : String(language).startsWith("fr") ? "fr-FR" : "en-GB";
    return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(parsed);
}

/**
 * badge: text of the main chip (role by default); chips: more chips (nodes);
 * rating / totalReviews: shown when given (null hides them); onRatingClick opens the reviews.
 */
export function ProfileHeaderCard({ user, badge, chips, rating = null, totalReviews = 0, onRatingClick, actions, avatar }) {
    const { t, i18n } = useTranslation();
    const name = fullNameOf(user);
    const since = memberSince(user?.createdAt, i18n.language);
    const image = getImageUrl(user?.profileImage);

    return (
        <Card elevation={0} sx={cardSx}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2.5} sx={{ alignItems: { xs: "center", md: "flex-start" }, justifyContent: "space-between" }}>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={2.5} sx={{ alignItems: { xs: "center", sm: "flex-start" }, minWidth: 0, flex: 1 }}>
                        {avatar || (
                            <Avatar src={image || undefined} alt={name} sx={{ width: { xs: 96, sm: 112 }, height: { xs: 96, sm: 112 }, fontSize: 36, bgcolor: "primary.main" }}>
                                {name.charAt(0).toUpperCase() || "U"}
                            </Avatar>
                        )}
                        <Box sx={{ flex: 1, minWidth: 0, textAlign: { xs: "center", sm: "start" } }}>
                            <Typography variant="h5" sx={{ fontWeight: 800, overflowWrap: "anywhere" }}>
                                {name || t("publicProfile.unknownUser", "User")}
                            </Typography>
                            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1, mt: 1, justifyContent: { xs: "center", sm: "flex-start" } }}>
                                <Chip
                                    size="small"
                                    color="primary"
                                    variant="outlined"
                                    label={badge || (user?.role ? t(`publicProfile.roles.${user.role}`, { defaultValue: user.role }) : t("publicProfile.member", "Member"))}
                                />
                                {chips}
                            </Stack>
                            {user?.bio && (
                                <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
                                    {user.bio}
                                </Typography>
                            )}
                            <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 2, mt: 1.75, alignItems: "center", justifyContent: { xs: "center", sm: "flex-start" } }}>
                                {since && (
                                    <Stack direction="row" spacing={0.7} sx={{ alignItems: "center" }}>
                                        <CalendarMonthOutlined fontSize="small" color="action" />
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                            {t("publicProfile.memberSince", { date: since })}
                                        </Typography>
                                    </Stack>
                                )}
                                {rating !== null && (
                                    <Stack
                                        direction="row"
                                        spacing={0.7}
                                        onClick={onRatingClick}
                                        sx={{ alignItems: "center", cursor: onRatingClick ? "pointer" : "default" }}
                                    >
                                        <Rating value={Number(rating) || 0} precision={0.1} readOnly size="small" />
                                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                            {Number(rating || 0).toFixed(1)}
                                        </Typography>
                                        <RateReviewOutlined fontSize="small" color="action" />
                                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                            {t("publicProfile.reviewCount", { count: totalReviews || 0 })}
                                        </Typography>
                                    </Stack>
                                )}
                            </Stack>
                        </Box>
                    </Stack>
                    {actions && (
                        <Stack direction={{ xs: "column", sm: "row", md: "column" }} spacing={1} sx={{ flexShrink: 0, width: { xs: "100%", md: "auto" } }}>
                            {actions}
                        </Stack>
                    )}
                </Stack>
            </CardContent>
        </Card>
    );
}

/** items: [{ key, label, value, icon: Component, color, onClick, note }] */
export function StatGrid({ items = [] }) {
    const columns = Math.min(Math.max(items.length, 1), 6);
    return (
        <Grid container spacing={2}>
            {items.map((item) => {
                const Icon = item.icon;
                return (
                    <Grid key={item.key} size={{ xs: 6, sm: 4, md: 12 / columns }}>
                        <Card
                            elevation={0}
                            onClick={item.onClick}
                            sx={{
                                ...cardSx,
                                borderRadius: 2.5,
                                height: "100%",
                                cursor: item.onClick ? "pointer" : "default",
                                transition: "border-color .2s",
                                "&:hover": item.onClick ? { borderColor: "primary.main" } : undefined,
                            }}
                        >
                            <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.25 }}>
                                    {Icon && <Icon sx={{ color: item.color || "primary.main", fontSize: 26 }} />}
                                    <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                        {item.value ?? 0}
                                    </Typography>
                                </Box>
                                <Typography variant="caption" sx={{ color: "text.secondary", display: "block", lineHeight: 1.4 }}>
                                    {item.label}
                                </Typography>
                                {item.note ? (
                                    <Typography variant="caption" sx={{ color: "warning.dark", fontWeight: 700, display: "block", lineHeight: 1.4 }}>
                                        {item.note}
                                    </Typography>
                                ) : null}
                            </CardContent>
                        </Card>
                    </Grid>
                );
            })}
        </Grid>
    );
}

const PERSONAL_FIELDS = [
    { key: "firstName", label: "First name", icon: PersonOutline },
    { key: "lastName", label: "Last name", icon: PersonOutline },
    { key: "email", label: "Email address", icon: EmailOutlined },
    { key: "phoneNumber", label: "Phone number", icon: PhoneOutlined },
    { key: "address", label: "Address", icon: LocationOnOutlined, fullWidth: true },
    { key: "bio", label: "Bio", icon: DescriptionOutlined, fullWidth: true },
];

/** Personal information of the account (the same in every service); edited in Settings. */
export function PersonalInfoCard({ profile = {}, fields = PERSONAL_FIELDS }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Card elevation={0} sx={{ ...cardSx, borderRadius: 2.5 }}>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "flex-start" }, mb: 2.5 }}>
                    <Box>
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                            {t("myProfile.personalInformation.title", "Personal information")}
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            {t("myProfile.personalInformation.subtitle", "Your personal details and contact information.")}
                        </Typography>
                    </Box>
                    <Button
                        variant="text"
                        startIcon={<EditOutlined />}
                        onClick={() => navigate("/setting")}
                        sx={{ textTransform: "none", fontWeight: 700, alignSelf: { xs: "flex-start", sm: "center" } }}
                    >
                        {t("account.editInSettings", "Edit in Settings")}
                    </Button>
                </Stack>
                <Grid container spacing={2}>
                    {fields.map((field) => {
                        const Icon = field.icon;
                        const value = profile?.[field.key];
                        return (
                            <Grid key={field.key} size={{ xs: 12, sm: field.fullWidth ? 12 : 6 }}>
                                <Box sx={{ height: "100%", minWidth: 0, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "background.default" }}>
                                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
                                        <Icon fontSize="small" color="action" />
                                        <Typography variant="caption" sx={{ color: "text.secondary", fontWeight: 700 }}>
                                            {t(`myProfile.personalInformation.${field.key}`, field.label)}
                                        </Typography>
                                    </Stack>
                                    <Typography
                                        variant="body2"
                                        sx={{ fontWeight: 500, minHeight: 22, whiteSpace: "pre-line", overflowWrap: "anywhere", color: value ? "text.primary" : "text.disabled" }}
                                    >
                                        {value || t("myProfile.personalInformation.notProvided", "Not provided")}
                                    </Typography>
                                </Box>
                            </Grid>
                        );
                    })}
                </Grid>
            </CardContent>
        </Card>
    );
}
