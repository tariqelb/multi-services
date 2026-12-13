// src/Apps/Companies/Profile/CompanyDetailsPage.jsx
//
// /services-companies/:id — the page of a company: cover, logo, name,
// verified badge, category, tagline, the contacts it shows (call, WhatsApp,
// email, site, social media); then tabs: about (description, facts, gallery,
// its listings in the other services), services (with prices), work
// (portfolio), places (addresses, map, opening hours).
// API: GET /api/company/companies/:id

import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, IconButton, Paper, Stack, Tab, Tabs, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import GroupsRoundedIcon from "@mui/icons-material/GroupsRounded";
import TranslateRoundedIcon from "@mui/icons-material/TranslateRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import LaunchRoundedIcon from "@mui/icons-material/LaunchRounded";
import DirectionsRoundedIcon from "@mui/icons-material/DirectionsRounded";
import ContactPhoneRoundedIcon from "@mui/icons-material/ContactPhoneRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PlacesMap from "../../../Components/Places/PlacesMap";
import UserPortfolio from "../../../Components/Profile/Portfolio/UserPortfolio";
import CompanyLogo from "../Components/CompanyLogo";
import VerifiedBadge from "../Components/VerifiedBadge";
import OpenNowChip from "../../../Components/Business/OpenNowChip";
import ContactButtons from "../../../Components/Business/ContactButtons";
import HoursList from "../../../Components/Business/HoursList";
import SaveCompanyButton from "../Components/SaveCompanyButton";
import { COLOR, areaLabel, categoryLabel, cityName, kindLabel, langOf, languageLabel, money, servicePrice, teamSizeLabel } from "../companyFormat";
import ShareButton from "../../../Components/Share/ShareButton";

const TABS = ["about", "services", "work", "places"];
const hasContact = (contact) => Boolean(contact && (contact.phone || contact.whatsappNumber || contact.email || contact.website || Object.values(contact.socials || {}).some(Boolean)));
const SERVICE_NAMES = { workers: "Daily Worker", driver: "Taxi Driver", transporter: "Transporter", courier: "Delivery man" };

function Fact({ icon, label, value }) {
    if (!value) return null;
    return (
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
            <Box sx={{ color: COLOR, display: "flex" }}>{icon}</Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
                <Typography sx={{ fontWeight: 700 }}>{value}</Typography>
            </Box>
        </Stack>
    );
}

export default function CompanyDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [search, setSearch] = useSearchParams();
    const tab = TABS.includes(search.get("tab")) ? search.get("tab") : "about";
    const [company, setCompany] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/company/companies/${id}`)
            .then(({ data }) => !cancelled && setCompany(data.company))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("companyApp.details.notFound", "Company not found.")));
        return () => {
            cancelled = true;
        };
    }, [id, t]);

    if (error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!company) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress color="secondary" /></Box>;

    const setTab = (value) => {
        const next = new URLSearchParams(search);
        if (value === "about") next.delete("tab");
        else next.set("tab", value);
        setSearch(next, { replace: true });
    };
    const countContact = () => axiosInstance.post(`/company/companies/${company.id}/contact`).catch(() => {});
    const located = (company.branches || []).filter((branch) => branch.lat != null);
    const firstPin = located[0];

    return (
        <Box component="main" sx={{ minWidth: 0, bgcolor: "background.default", minHeight: "calc(100vh - 4rem)" }}>
            {/* Cover */}
            <Box sx={{ position: "relative", height: { xs: 150, md: 230 }, background: company.cover?.path ? `center / cover no-repeat url(${getImageUrl(company.cover.path)})` : `linear-gradient(135deg, #2E1065, ${COLOR} 60%, #A78BFA)` }}>
                <IconButton onClick={() => navigate(-1)} aria-label={t("companyApp.actions.back", "Back")} sx={{ position: "absolute", top: 12, insetInlineStart: 12, bgcolor: "rgba(255,255,255,.92)", "&:hover": { bgcolor: "background.paper" } }}>
                    <ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />
                </IconButton>
            </Box>

            <Box sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto", mt: { xs: -6, md: -8 }, position: "relative" }}>
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "20px", boxShadow: "0 12px 30px rgba(15,23,42,.08)" }}>
                    <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 2, md: 3 }} sx={{ alignItems: { md: "flex-end" } }}>
                        <CompanyLogo company={company} size={104} sx={{ mt: { md: -9 }, border: "4px solid var(--ms-FFFFFF)" }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                                <Typography component="h1" sx={{ fontWeight: 900, fontSize: { xs: "1.6rem", md: "2rem" }, lineHeight: 1.2 }}>{company.name}</Typography>
                                {company.verified && <VerifiedBadge />}
                            </Stack>
                            <Typography sx={{ color: COLOR, fontWeight: 700, mt: 0.5 }}>
                                {categoryLabel(t, company.category)} · {kindLabel(t, company.kind)}
                            </Typography>
                            {company.tagline && <Typography sx={{ color: "text.secondary", mt: 0.5 }}>{company.tagline}</Typography>}
                            <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 1, alignItems: "center", flexWrap: "wrap" }}>
                                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary" }}>
                                    <PlaceRoundedIcon sx={{ fontSize: 17 }} />
                                    <Typography variant="body2">{cityName(company.baseCity, lang)}</Typography>
                                </Stack>
                                <OpenNowChip open={company.openNow} />
                            </Stack>
                        </Box>
                        <Stack spacing={1} sx={{ minWidth: { md: 220 } }}>
                            {company.isOwner ? (
                                <Button variant="contained" color="secondary" startIcon={<EditRoundedIcon />} onClick={() => navigate("/services-companies/publish")}>
                                    {t("companyApp.details.edit", "Edit my page")}
                                </Button>
                            ) : (
                                <SaveCompanyButton companyId={company.id} variant="button" />
                            )}
                            <ShareButton type="company" id={company.id} title={company.name} label={company.isOwner ? t("share.myPage", "Share my page") : undefined} color={COLOR} />
                            {firstPin && (
                                <Button variant="outlined" color="secondary" startIcon={<DirectionsRoundedIcon />} component="a" href={`https://www.google.com/maps/dir/?api=1&destination=${firstPin.lat},${firstPin.lng}`} target="_blank" rel="noopener noreferrer">
                                    {t("companyApp.details.directions", "Directions")}
                                </Button>
                            )}
                        </Stack>
                    </Stack>
                    <Box sx={{ mt: 2, pt: 2, borderTop: "1px solid", borderColor: "divider" }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.25, color: COLOR }}>
                            <ContactPhoneRoundedIcon fontSize="small" />
                            <Typography sx={{ fontWeight: 800, color: "text.primary" }}>{t("companyApp.details.contact", "Contact")}</Typography>
                        </Stack>
                        {hasContact(company.contact) ? (
                            <ContactButtons contact={company.contact} onContact={company.isOwner ? undefined : countContact} />
                        ) : (
                            <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("companyApp.details.noContact", "This company does not show its contacts.")}</Typography>
                        )}
                    </Box>
                </Paper>

                <Paper variant="outlined" sx={{ mt: 2, borderRadius: "16px", overflow: "hidden" }}>
                    <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" allowScrollButtonsMobile textColor="secondary" indicatorColor="secondary" sx={{ px: 1 }}>
                        <Tab value="about" label={t("companyApp.details.tabs.about", "About")} />
                        <Tab value="services" label={t("companyApp.details.tabs.services", "Services and prices ({{count}})", { count: company.services?.length || 0 })} />
                        <Tab value="work" label={t("companyApp.details.tabs.work", "Our work")} />
                        <Tab value="places" label={t("companyApp.details.tabs.places", "Address and hours")} />
                    </Tabs>
                </Paper>

                <Box sx={{ mt: 2, mb: 6 }}>
                    {tab === "about" && (
                        <Stack spacing={2}>
                            <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "16px" }}>
                                <Typography sx={{ whiteSpace: "pre-line", lineHeight: 1.8, overflowWrap: "anywhere" }} dir="auto">{company.description}</Typography>
                                {company.subServices?.length > 0 && (
                                    <Stack direction="row" useFlexGap sx={{ gap: 0.75, flexWrap: "wrap", mt: 2 }}>
                                        {company.subServices.map((item) => (
                                            <Chip key={item} label={item} sx={{ bgcolor: "tint.EDE9FE", color: "tintText.5B21B6", fontWeight: 600 }} />
                                        ))}
                                    </Stack>
                                )}
                            </Paper>
                            <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "16px" }}>
                                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 2 }}>
                                    <Fact icon={<CalendarMonthRoundedIcon />} label={t("companyApp.details.founded", "Founded")} value={company.foundedYear} />
                                    <Fact icon={<GroupsRoundedIcon />} label={t("companyApp.details.team", "Team")} value={company.teamSize ? teamSizeLabel(t, company.teamSize) : ""} />
                                    <Fact icon={<PublicRoundedIcon />} label={t("companyApp.details.area", "Works")} value={areaLabel(t, company.serviceArea)} />
                                    <Fact icon={<TranslateRoundedIcon />} label={t("companyApp.details.languages", "Languages")} value={(company.languages || []).map((item) => languageLabel(t, item)).join(", ")} />
                                </Box>
                                {company.serviceArea === "region" && company.serviceCities?.length > 0 && (
                                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
                                        {t("companyApp.details.cities", "Also works in: {{cities}}", { cities: company.serviceCities.map((city) => cityName(city, lang)).join(", ") })}
                                    </Typography>
                                )}
                            </Paper>
                            {company.images?.length > 0 && (
                                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.25 }}>
                                    {company.images.map((image) => (
                                        <Box key={image.path} component="a" href={getImageUrl(image.path)} target="_blank" rel="noopener noreferrer">
                                            <Box component="img" src={getImageUrl(image.path)} alt="" loading="lazy" sx={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: "14px", display: "block" }} />
                                        </Box>
                                    ))}
                                </Box>
                            )}
                            {(company.listings?.length > 0 || company.profiles?.length > 0) && (
                                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "16px" }}>
                                    <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("companyApp.details.elsewhere", "Also on MultiServices")}</Typography>
                                    {company.profiles?.length > 0 && (
                                        <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap", mb: company.listings?.length ? 2 : 0 }}>
                                            {company.profiles.map((item) => (
                                                <Button key={item.service} size="small" variant="outlined" endIcon={<LaunchRoundedIcon />} onClick={() => navigate(item.link)}>
                                                    {t(`companyApp.details.profileIn.${item.service}`, SERVICE_NAMES[item.service] || item.service)}
                                                </Button>
                                            ))}
                                        </Stack>
                                    )}
                                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.5 }}>
                                        {(company.listings || []).map((item) => (
                                            <Paper key={`${item.kind}-${item.id}`} variant="outlined" onClick={() => navigate(item.link)} sx={{ borderRadius: "12px", overflow: "hidden", cursor: "pointer", "&:hover": { boxShadow: 3 } }}>
                                                <Box sx={{ aspectRatio: "4 / 3", bgcolor: "tint.EDE9FE", background: item.image ? `center / cover no-repeat url(${getImageUrl(item.image)})` : undefined }} />
                                                <Box sx={{ p: 1 }}>
                                                    <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{item.title}</Typography>
                                                    {item.price != null && <Typography variant="caption" sx={{ color: COLOR, fontWeight: 800 }}>{money(t, item.price, lang)}</Typography>}
                                                </Box>
                                            </Paper>
                                        ))}
                                    </Box>
                                </Paper>
                            )}
                        </Stack>
                    )}

                    {tab === "services" && (
                        <Stack spacing={1.25}>
                            {!company.services?.length && <Alert severity="info">{t("companyApp.details.noServices", "This company did not list its services yet: contact it to ask.")}</Alert>}
                            {(company.services || []).map((service) => (
                                <Paper key={service.id} variant="outlined" sx={{ p: 2, borderRadius: "14px" }}>
                                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "center" } }}>
                                        <Box sx={{ flex: 1, minWidth: 0 }}>
                                            <Typography sx={{ fontWeight: 800 }}>{service.title}</Typography>
                                            {service.description && <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.25, whiteSpace: "pre-line" }}>{service.description}</Typography>}
                                        </Box>
                                        <Typography sx={{ fontWeight: 900, color: COLOR, whiteSpace: "nowrap" }}>{servicePrice(t, service, lang)}</Typography>
                                    </Stack>
                                </Paper>
                            ))}
                        </Stack>
                    )}

                    {tab === "work" && <UserPortfolio api="/company/portfolio" userId={company.ownerId} title={t("companyApp.details.portfolio", "Our work")} />}

                    {tab === "places" && (
                        <Stack spacing={2}>
                            {located.length > 0 && (
                                <Paper variant="outlined" sx={{ borderRadius: "16px", overflow: "hidden" }}>
                                    <PlacesMap height={300} line={false} places={located.map((branch, index) => ({ ...branch, color: index ? "#A78BFA" : COLOR, label: branch.name || branch.address || cityName(branch.city, lang), pin: true }))} />
                                </Paper>
                            )}
                            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0,1fr))" }, gap: 2 }}>
                                {(company.branches || []).map((branch, index) => (
                                    <Paper key={index} variant="outlined" sx={{ p: 2, borderRadius: "16px" }}>
                                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                                            <Typography sx={{ fontWeight: 800 }}>{branch.name || (branch.main ? t("companyApp.details.mainBranch", "Main address") : t("companyApp.details.branch", "Branch {{number}}", { number: index + 1 }))}</Typography>
                                            <OpenNowChip open={branch.openNow} />
                                        </Stack>
                                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "flex-start", mb: 1.5 }}>
                                            <PlaceRoundedIcon sx={{ fontSize: 18, color: COLOR, mt: 0.25 }} />
                                            <Typography variant="body2">{[branch.address, cityName(branch.city, lang)].filter(Boolean).join(", ")}</Typography>
                                        </Stack>
                                        {branch.lat != null && (
                                            <Button size="small" sx={{ mb: 1 }} component="a" href={`https://www.google.com/maps/dir/?api=1&destination=${branch.lat},${branch.lng}`} target="_blank" rel="noopener noreferrer">
                                                {t("companyApp.details.directions", "Directions")}
                                            </Button>
                                        )}
                                        {branch.phone && (
                                            <Typography variant="body2" sx={{ mb: 1 }}>
                                                <Box component="a" href={`tel:${branch.phone}`} dir="ltr" sx={{ color: "primary.main", fontWeight: 700 }}>{branch.phone}</Box>
                                            </Typography>
                                        )}
                                        <HoursList hours={branch.hours} />
                                    </Paper>
                                ))}
                            </Box>
                        </Stack>
                    )}

                </Box>
            </Box>
        </Box>
    );
}
