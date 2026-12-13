// src/Apps/Companies/Profile/MyCompanyPage.jsx
//
// /services-companies/me — the dashboard of my company page: visibility,
// figures (views, contact clicks, saves), the contacts the page shows,
// "Verified business" request (optional), portfolio and deleting the page.
// Without a page: what Services & Companies offers and "Publish my company".
// API: /api/company/me, /me/summary, /me/visibility, /me/verification

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Switch, TextField, Typography } from "@mui/material";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import AddBusinessRoundedIcon from "@mui/icons-material/AddBusinessRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import TouchAppRoundedIcon from "@mui/icons-material/TouchAppRounded";
import BookmarkRoundedIcon from "@mui/icons-material/BookmarkRounded";
import ListAltRoundedIcon from "@mui/icons-material/ListAltRounded";
import ContactPhoneRoundedIcon from "@mui/icons-material/ContactPhoneRounded";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PortfolioSection from "../../../Components/Profile/Portfolio/PortfolioSection";
import CompanyLogo from "../Components/CompanyLogo";
import VerifiedBadge from "../Components/VerifiedBadge";
import SocialLinks from "../../../Components/Business/SocialLinks";
import { COLOR, categoryLabel, cityName, formatNumber, langOf } from "../companyFormat";
import ShareButton from "../../../Components/Share/ShareButton";

function Tile({ icon, label, value, hint, color = COLOR }) {
    return (
        <Paper variant="outlined" sx={{ p: 2, borderRadius: "14px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", color }}>
                {icon}
                <Typography variant="body2" sx={{ fontWeight: 700, color: "text.secondary" }}>{label}</Typography>
            </Stack>
            <Typography sx={{ fontWeight: 900, fontSize: "1.6rem", mt: 0.5 }}>{value}</Typography>
            {hint && <Typography variant="caption" sx={{ color: "text.secondary" }}>{hint}</Typography>}
        </Paper>
    );
}

function Card({ title, icon, children, action }) {
    return (
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                {icon}
                <Typography sx={{ fontWeight: 800, flex: 1 }}>{title}</Typography>
                {action}
            </Stack>
            {children}
        </Paper>
    );
}

/** What the page shows to reach the company: each contact shown or hidden, the social media. */
function ContactsSummary({ company, account }) {
    const { t } = useTranslation();
    const visible = company.contactVisibility || {};
    const rows = [
        { key: "phone", icon: <PhoneRoundedIcon fontSize="small" />, label: t("companyApp.form.showPhone", "Phone"), value: company.businessPhone || account?.phone || "" },
        { key: "whatsapp", icon: <WhatsAppIcon fontSize="small" />, label: "WhatsApp", value: account?.whatsappNumber || "" },
        { key: "email", icon: <MailOutlineRoundedIcon fontSize="small" />, label: t("business.contact.email", "Email"), value: company.email || "" },
    ];
    return (
        <Stack spacing={1}>
            {rows.map((row) => {
                const shown = Boolean(visible[row.key] && row.value);
                return (
                    <Stack key={row.key} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Box sx={{ color: COLOR, display: "flex" }}>{row.icon}</Box>
                        <Typography variant="body2" sx={{ fontWeight: 700, minWidth: 80 }}>{row.label}</Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary", flex: 1, minWidth: 0 }} dir={row.value ? "ltr" : undefined} noWrap>{row.value || "—"}</Typography>
                        <Chip size="small" color={shown ? "success" : "default"} variant={shown ? "filled" : "outlined"} label={shown ? t("companyApp.form.shown", "Shown") : t("companyApp.form.hidden", "Hidden")} />
                    </Stack>
                );
            })}
            {Object.keys(company.socials || {}).length > 0 ? (
                <SocialLinks socials={company.socials} size="small" />
            ) : (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{t("companyApp.me.noSocials", "No social media yet: add your pages so clients can follow you.")}</Typography>
            )}
        </Stack>
    );
}

function Verification({ company, onChanged }) {
    const { t } = useTranslation();
    const verification = company.verification || {};
    const [form, setForm] = useState({ ice: verification.ice || "", rc: verification.rc || "", legalName: verification.legalName || "" });
    const [file, setFile] = useState(null);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const input = useRef(null);
    const status = verification.status || "none";

    const send = async () => {
        try {
            setBusy(true);
            setErrors({});
            setMessage("");
            const body = new FormData();
            Object.entries(form).forEach(([key, value]) => body.append(key, value));
            if (file) body.append("image", file);
            await axiosInstance.post("/company/me/verification", body);
            onChanged();
        } catch (requestError) {
            setErrors(requestError.response?.data?.errors || {});
            setMessage(requestError.response?.data?.message || t("companyApp.verify.failed", "Unable to send your verification."));
        } finally {
            setBusy(false);
        }
    };

    if (status === "verified") {
        return (
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                <VerifiedBadge size="medium" />
                <Typography variant="body2" sx={{ color: "text.secondary" }}>{t("companyApp.verify.done", "Clients see the badge on your page and in the list.")}</Typography>
            </Stack>
        );
    }
    return (
        <Stack spacing={1.5}>
            {status === "pending" && <Alert severity="info">{t("companyApp.verify.pending", "Sent: our team checks it in a few days. You can still change it.")}</Alert>}
            {status === "rejected" && <Alert severity="warning">{t("companyApp.verify.rejected", "Not accepted: {{note}}", { note: verification.note || "" })}</Alert>}
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("companyApp.verify.text", "Optional. Give your ICE and RC numbers (and a photo of your trade register extract if you want): the team checks them and your page gets the “Verified business” badge. The numbers are never shown.")}
            </Typography>
            <>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0,1fr))" }, "& > :last-child": { gridColumn: { sm: "1 / -1" } }, gap: 1.5 }}>
                        <TextField size="small" label="ICE" value={form.ice} onChange={(event) => setForm({ ...form, ice: event.target.value })} error={Boolean(errors.ice)} helperText={errors.ice || t("companyApp.verify.iceHint", "15 digits")} slotProps={{ htmlInput: { maxLength: 20, dir: "ltr", inputMode: "numeric" } }} />
                        <TextField size="small" label="RC" value={form.rc} onChange={(event) => setForm({ ...form, rc: event.target.value })} error={Boolean(errors.rc)} helperText={errors.rc || t("companyApp.verify.rcHint", "Number and city")} slotProps={{ htmlInput: { maxLength: 40 } }} />
                        <TextField size="small" label={t("companyApp.verify.legalName", "Legal name (optional)")} value={form.legalName} onChange={(event) => setForm({ ...form, legalName: event.target.value })} slotProps={{ htmlInput: { maxLength: 120 } }} />
                    </Box>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" } }}>
                        <Button size="small" variant="outlined" onClick={() => input.current?.click()}>
                            {file ? file.name : verification.hasDocument ? t("companyApp.verify.changeDocument", "Change the document photo") : t("companyApp.verify.document", "Photo of the document (optional)")}
                        </Button>
                        <Box sx={{ flex: 1 }} />
                        <Button variant="contained" color="secondary" startIcon={<VerifiedRoundedIcon />} disabled={busy} onClick={send}>
                            {status === "none" ? t("companyApp.verify.send", "Ask for the badge") : t("companyApp.verify.resend", "Send again")}
                        </Button>
                    </Stack>
                    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => setFile(event.target.files?.[0] || null)} />
                    {message && <Alert severity="error">{message}</Alert>}
            </>
        </Stack>
    );
}

function NoCompany() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    return (
        <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: "20px", textAlign: "center", background: "linear-gradient(180deg, var(--ms-F5F3FF), var(--ms-FFFFFF))" }}>
            <AddBusinessRoundedIcon sx={{ fontSize: 56, color: COLOR }} />
            <Typography variant="h5" sx={{ fontWeight: 900, mt: 1 }}>{t("companyApp.me.noCompany", "Your company is not on MultiServices yet")}</Typography>
            <Typography sx={{ color: "text.secondary", mt: 1, maxWidth: 560, mx: "auto" }}>
                {t("companyApp.me.noCompanyText", "Publish its page for free: your services and prices, your work, your address on the map, your hours, your contacts and social media. Clients find you and contact you directly.")}
            </Typography>
            <Button variant="contained" color="secondary" size="large" startIcon={<AddBusinessRoundedIcon />} sx={{ mt: 2.5 }} onClick={() => navigate("/services-companies/publish")}>
                {t("companyApp.banner.publish", "Publish my company")}
            </Button>
        </Paper>
    );
}

export default function MyCompanyPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const location = useLocation();
    const [state, setState] = useState({ loading: true, company: null, account: null });
    const [summary, setSummary] = useState(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [notice, setNotice] = useState(location.state?.saved ? t("companyApp.me.savedNotice", "Your page is saved.") : "");

    const load = useCallback(async () => {
        try {
            const [{ data }, summaryResponse] = await Promise.all([axiosInstance.get("/company/me"), axiosInstance.get("/company/me/summary").catch(() => ({ data: null }))]);
            setState({ loading: false, company: data.company, account: data.account });
            setSummary(summaryResponse.data);
        } catch {
            setState((current) => ({ ...current, loading: false }));
        }
    }, []);

    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);

    if (state.loading) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress color="secondary" /></Box>;
    const { company } = state;
    const counts = summary?.counts || {};
    const onMap = (company?.branches || []).some((branch) => branch.lat != null);

    const setVisible = async (visible) => {
        try {
            await axiosInstance.patch("/company/me/visibility", { status: visible ? "active" : "hidden" });
            setState((current) => ({ ...current, company: { ...current.company, status: visible ? "active" : "hidden" } }));
        } catch (requestError) {
            setNotice(requestError.response?.data?.message || "");
        }
    };
    const remove = async () => {
        await axiosInstance.delete("/company/me").catch(() => {});
        setConfirmDelete(false);
        navigate("/services-companies");
    };

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1200, mx: "auto" }}>
            <Stack spacing={2.5}>
                {notice && <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert>}
                <Box>
                    <Button variant="outlined" startIcon={<BookmarkRoundedIcon />} onClick={() => navigate("/services-companies/saved")}>
                        {t("companyApp.me.savedCompanies", "Saved companies ({{count}})", { count: counts.saved || 0 })}
                    </Button>
                </Box>

                {!company ? (
                    <NoCompany />
                ) : (
                    <>
                        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: "20px" }}>
                            <Stack direction={{ xs: "column", md: "row" }} spacing={2} sx={{ alignItems: { md: "center" } }}>
                                <CompanyLogo company={company} size={72} />
                                <Box sx={{ flex: 1, minWidth: { xs: 0, md: 240 } }}>
                                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                                        <Typography variant="h5" sx={{ fontWeight: 900 }}>{company.name}</Typography>
                                        {company.verified && <VerifiedBadge />}
                                        {company.status === "blocked" && <Chip color="error" label={t("companyApp.me.blocked", "Blocked by the team")} />}
                                    </Stack>
                                    <Typography sx={{ color: COLOR, fontWeight: 700 }}>{categoryLabel(t, company.category)} · {cityName(company.baseCity, lang)}</Typography>
                                </Box>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", flexShrink: 1, minWidth: 0 }}>
                                    {company.status !== "blocked" && (
                                        <Stack direction="row" sx={{ alignItems: "center" }}>
                                            <Switch checked={company.status === "active"} onChange={(event) => setVisible(event.target.checked)} color="secondary" />
                                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{company.status === "active" ? t("companyApp.me.visible", "Visible") : t("companyApp.me.hidden", "Hidden")}</Typography>
                                        </Stack>
                                    )}
                                    <Button variant="outlined" startIcon={<VisibilityRoundedIcon />} onClick={() => navigate(`/services-companies/${company.id}`)}>{t("companyApp.me.view", "View my page")}</Button>
                                    <ShareButton type="company" id={company.id} title={company.name} label={t("share.myPage", "Share my page")} color={COLOR} />
                                    <Button variant="contained" color="secondary" startIcon={<EditRoundedIcon />} onClick={() => navigate("/services-companies/publish")}>{t("companyApp.me.edit", "Edit")}</Button>
                                </Stack>
                            </Stack>
                        </Paper>

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" }, gap: 1.5 }}>
                            <Tile icon={<VisibilityRoundedIcon />} label={t("companyApp.me.views", "Page views")} value={formatNumber(company.views, lang)} />
                            <Tile icon={<TouchAppRoundedIcon />} label={t("companyApp.me.contacts", "Contact clicks")} value={formatNumber(company.contactClicks, lang)} hint={t("companyApp.me.contactsHint", "Call, WhatsApp, email, site, social media")} color="#16A34A" />
                            <Tile icon={<BookmarkRoundedIcon />} label={t("companyApp.me.saves", "Saved by clients")} value={formatNumber(company.saves ?? counts.saves, lang)} color="#CA8A04" />
                            <Tile icon={<ListAltRoundedIcon />} label={t("companyApp.me.services", "Services listed")} value={formatNumber(company.services?.length || 0, lang)} color="#0891B2" />
                        </Box>

                        {!onMap && (
                            <Alert severity="info" icon={<MapRoundedIcon />} action={<Button color="inherit" size="small" onClick={() => navigate("/services-companies/publish")}>{t("companyApp.me.addPin", "Add it")}</Button>}>
                                {t("companyApp.me.noPin", "Your address is not on the map: pin it so clients near you find you on the map.")}
                            </Alert>
                        )}

                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0,1fr))" }, gap: 2 }}>
                            <Card
                                title={t("companyApp.me.contactsTitle", "Your contacts on the page")}
                                icon={<ContactPhoneRoundedIcon sx={{ color: COLOR }} />}
                                action={<Button size="small" onClick={() => navigate("/services-companies/publish")}>{t("companyApp.me.edit", "Edit")}</Button>}
                            >
                                <ContactsSummary company={company} account={state.account} />
                            </Card>
                            <Card title={t("companyApp.verify.title", "Verified business")} icon={<VerifiedRoundedIcon sx={{ color: "#2563EB" }} />}>
                                <Verification company={company} onChanged={load} />
                            </Card>
                        </Box>

                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("companyApp.details.portfolio", "Our work")}</Typography>
                            <PortfolioSection api="/company/portfolio" mine />
                        </Paper>

                        <Box>
                            <Button color="error" onClick={() => setConfirmDelete(true)}>{t("companyApp.me.delete", "Delete my company page")}</Button>
                        </Box>
                    </>
                )}
            </Stack>
            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
                <DialogTitle sx={{ fontWeight: 800 }}>{t("companyApp.me.deleteTitle", "Delete your company page?")}</DialogTitle>
                <DialogContent>
                    <Typography>{t("companyApp.me.deleteText", "The page, its photos and the saves of clients are removed.")}</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)}>{t("companyApp.actions.cancel", "Cancel")}</Button>
                    <Button color="error" variant="contained" onClick={remove}>{t("companyApp.me.deleteConfirm", "Delete")}</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
}
