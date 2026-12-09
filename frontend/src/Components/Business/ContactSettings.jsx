// src/Components/Business/ContactSettings.jsx
//
// "How clients reach you" in the form of a business page: business phone and
// email, a Shown / Hidden switch for the phone, WhatsApp and email, the
// website and the social media. The phone shown is the business phone, else
// the phone of the account; WhatsApp is the number of the account.
// value: { businessPhone, email, website, socials, contactVisibility }
// isReachable(value, account) (businessUtils.js) tells if at least one way to reach is shown.

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Paper, Stack, Switch, TextField, Typography } from "@mui/material";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import ShareRoundedIcon from "@mui/icons-material/ShareRounded";

import { FormGrid } from "../ui/FormKit";
import { SOCIAL_NETWORKS, contactValues, isReachable } from "./businessUtils";

function ContactToggle({ icon, title, value, empty, checked, onChange, color }) {
    const { t } = useTranslation();
    return (
        <Paper variant="outlined" sx={{ p: 1.5, borderRadius: "12px", display: "flex", alignItems: "center", gap: 1.5, opacity: value ? 1 : 0.75 }}>
            <Box sx={{ color, display: "flex" }}>{icon}</Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }} dir={value ? "ltr" : undefined} noWrap>{value || empty}</Typography>
            </Box>
            <Stack sx={{ alignItems: "center" }}>
                <Switch checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={!value} slotProps={{ input: { "aria-label": title } }} />
                <Typography variant="caption" sx={{ color: checked && value ? "success.main" : "text.secondary", fontWeight: 700, mt: -0.75 }}>
                    {checked && value ? t("business.contactForm.shown", "Shown") : t("business.contactForm.hidden", "Hidden")}
                </Typography>
            </Stack>
        </Paper>
    );
}

export default function ContactSettings({ value, onChange, account, errors = {}, color = "#7C3AED" }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const shown = contactValues(value, account);
    const visible = value.contactVisibility || {};
    const set = (key) => (event) => onChange({ ...value, [key]: event.target.value });
    const setVisible = (key) => (checked) => onChange({ ...value, contactVisibility: { ...visible, [key]: checked } });
    const reachable = isReachable(value, account);

    return (
        <Stack spacing={2.5}>
            <FormGrid>
                <TextField type="tel" label={t("business.contactForm.businessPhone", "Business phone (optional)")} helperText={t("business.contactForm.businessPhoneHint", "Empty: the phone of your account is shown.")} value={value.businessPhone || ""} onChange={set("businessPhone")} slotProps={{ htmlInput: { maxLength: 20, dir: "ltr" } }} />
                <TextField type="email" label={t("business.contactForm.email", "Business email (optional)")} value={value.email || ""} onChange={set("email")} error={Boolean(errors.email)} helperText={errors.email} slotProps={{ htmlInput: { maxLength: 254, dir: "ltr" } }} />
            </FormGrid>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0,1fr))" }, gap: 1.5 }}>
                <ContactToggle color={color} icon={<PhoneRoundedIcon />} title={t("business.contactForm.phone", "Phone")} value={shown.phone} empty={t("business.contactForm.noPhone", "Add a business phone, or your phone in Settings")} checked={Boolean(visible.phone)} onChange={setVisible("phone")} />
                <ContactToggle color={color} icon={<WhatsAppIcon />} title="WhatsApp" value={shown.whatsapp} empty={t("business.contactForm.noWhatsapp", "Add your WhatsApp number in Settings")} checked={Boolean(visible.whatsapp)} onChange={setVisible("whatsapp")} />
                <ContactToggle color={color} icon={<MailOutlineRoundedIcon />} title={t("business.contact.email", "Email")} value={shown.email} empty={t("business.contactForm.noEmail", "Write your business email above")} checked={Boolean(visible.email)} onChange={setVisible("email")} />
            </Box>
            {!shown.whatsapp && (
                <Box>
                    <Button size="small" onClick={() => navigate("/setting")}>{t("business.contactForm.settings", "Settings")}</Button>
                </Box>
            )}
            <TextField label={t("business.contactForm.website", "Website (optional)")} placeholder="www.example.ma" value={value.website || ""} onChange={set("website")} slotProps={{ htmlInput: { maxLength: 300, dir: "ltr" } }} />
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <ShareRoundedIcon sx={{ color }} fontSize="small" />
                <Typography variant="subtitle2">{t("business.contactForm.socials", "Social media (optional)")}</Typography>
            </Stack>
            <FormGrid>
                {SOCIAL_NETWORKS.map((item) => (
                    <TextField
                        key={item.value}
                        size="small"
                        label={item.label}
                        placeholder={t("business.contactForm.socialHint", "Link to your page")}
                        value={value.socials?.[item.value] || ""}
                        onChange={(event) => onChange({ ...value, socials: { ...(value.socials || {}), [item.value]: event.target.value } })}
                        slotProps={{ htmlInput: { maxLength: 300, dir: "ltr" } }}
                    />
                ))}
            </FormGrid>
            {(!reachable || errors.contact) && (
                <Alert severity="warning">{errors.contact || t("business.contactForm.required", "Show at least one way to reach you: a phone, WhatsApp, an email, a website or a social media page.")}</Alert>
            )}
        </Stack>
    );
}
