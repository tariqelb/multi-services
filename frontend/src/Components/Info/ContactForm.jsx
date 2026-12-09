// Contact form of the public Contact page: works without an account.
// Sent to POST /api/feedback/contact and read by the admins in the Feedback
// page (type "contact"). Text: discoverContent.js.

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Alert, Box, Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from "@mui/material";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import MarkEmailReadRoundedIcon from "@mui/icons-material/MarkEmailReadRounded";

import axiosInstance from "../../api/axiosInstance";
import { getDiscoverContent } from "./discoverContent";

const EMPTY = { name: "", email: "", phone: "", topic: "about", subject: "", message: "", website: "" };
const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const PHONE_PATTERN = /^\+?[0-9 ().-]{6,20}$/;

function check(values) {
    const errors = {};
    if (values.name.trim().length < 2) errors.name = true;
    if (!EMAIL_PATTERN.test(values.email.trim())) errors.email = true;
    if (values.phone.trim() && !PHONE_PATTERN.test(values.phone.trim())) errors.phone = true;
    if (values.subject.trim().length < 3) errors.subject = true;
    if (values.message.trim().length < 10) errors.message = true;
    return errors;
}

export default function ContactForm() {
    const { i18n } = useTranslation();
    const form = getDiscoverContent(i18n.resolvedLanguage || i18n.language).form;

    // When the visitor opened the form (robots send it at once).
    const startedAt = useRef(0);
    useEffect(() => {
        startedAt.current = Date.now();
    }, []);
    const [values, setValues] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [sending, setSending] = useState(false);
    const [failure, setFailure] = useState("");
    const [sentTo, setSentTo] = useState("");

    const set = (key) => (event) => {
        const value = event.target.value;
        setValues((previous) => ({ ...previous, [key]: value }));
        if (errors[key]) setErrors((previous) => ({ ...previous, [key]: false }));
    };

    const submit = async (event) => {
        event.preventDefault();
        if (sending) return;

        const found = check(values);
        setErrors(found);
        setFailure("");
        if (Object.keys(found).length) return;

        setSending(true);
        try {
            await axiosInstance.post("/feedback/contact", { ...values, startedAt: startedAt.current });
            setSentTo(values.email.trim());
            setValues(EMPTY);
        } catch (error) {
            const status = error.response?.status;
            const serverErrors = error.response?.data?.errors;
            if (status === 400 && serverErrors) {
                setErrors(Object.fromEntries(Object.keys(serverErrors).map((key) => [key, true])));
            } else {
                setFailure(status === 429 ? form.errors.tooMany : form.errors.generic);
            }
        } finally {
            setSending(false);
        }
    };

    if (sentTo) {
        return (
            <Card variant="outlined" sx={{ borderRadius: "16px" }}>
                <CardContent sx={{ p: { xs: 3, md: 4 }, textAlign: "center" }}>
                    <MarkEmailReadRoundedIcon sx={{ fontSize: 48, color: "success.main" }} />
                    <Typography variant="h6" sx={{ fontWeight: 800, mt: 1 }}>{form.sentTitle}</Typography>
                    <Typography sx={{ color: "text.secondary", mt: 0.5, overflowWrap: "anywhere" }}>
                        {form.sentText.replace("{{email}}", sentTo)}
                    </Typography>
                    <Button
                        variant="outlined"
                        sx={{ mt: 2.5 }}
                        onClick={() => {
                            startedAt.current = Date.now();
                            setSentTo("");
                        }}
                    >
                        {form.another}
                    </Button>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card variant="outlined" sx={{ borderRadius: "16px" }}>
            <CardContent sx={{ p: { xs: 2.5, md: 4 }, "&:last-child": { pb: { xs: 2.5, md: 4 } } }}>
                <Typography variant="h6" component="h2" sx={{ fontWeight: 800 }}>{form.title}</Typography>
                <Typography sx={{ color: "text.secondary", mt: 0.5, mb: 2.5 }}>{form.subtitle}</Typography>

                <Box component="form" noValidate onSubmit={submit}>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
                        <TextField
                            label={form.name}
                            value={values.name}
                            onChange={set("name")}
                            error={Boolean(errors.name)}
                            helperText={errors.name ? form.errors.name : " "}
                            autoComplete="name"
                            required
                            slotProps={{ htmlInput: { maxLength: 80 } }}
                        />
                        <TextField
                            label={form.email}
                            type="email"
                            value={values.email}
                            onChange={set("email")}
                            error={Boolean(errors.email)}
                            helperText={errors.email ? form.errors.email : " "}
                            autoComplete="email"
                            required
                            slotProps={{ htmlInput: { maxLength: 254, dir: "ltr" } }}
                        />
                        <TextField
                            label={form.phone}
                            type="tel"
                            value={values.phone}
                            onChange={set("phone")}
                            error={Boolean(errors.phone)}
                            helperText={errors.phone ? form.errors.phone : " "}
                            autoComplete="tel"
                            slotProps={{ htmlInput: { maxLength: 20, dir: "ltr" } }}
                        />
                        <TextField select label={form.topic} value={values.topic} onChange={set("topic")} helperText=" ">
                            {Object.entries(form.topics).map(([key, label]) => (
                                <MenuItem key={key} value={key}>{label}</MenuItem>
                            ))}
                        </TextField>
                    </Box>

                    <Stack spacing={2} sx={{ mt: 0 }}>
                        <TextField
                            label={form.subject}
                            value={values.subject}
                            onChange={set("subject")}
                            error={Boolean(errors.subject)}
                            helperText={errors.subject ? form.errors.subject : " "}
                            required
                            slotProps={{ htmlInput: { maxLength: 150 } }}
                        />
                        <TextField
                            label={form.message}
                            value={values.message}
                            onChange={set("message")}
                            error={Boolean(errors.message)}
                            helperText={errors.message ? form.errors.message : form.messageHelp.replace("{{count}}", values.message.length)}
                            required
                            multiline
                            minRows={5}
                            slotProps={{ htmlInput: { maxLength: 3000 } }}
                        />
                    </Stack>

                    {/* Left empty by people; robots fill it. */}
                    <Box aria-hidden="true" sx={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
                        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set("website")} />
                    </Box>

                    {failure && <Alert severity="error" sx={{ mt: 2 }}>{failure}</Alert>}

                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        disabled={sending}
                        endIcon={<SendRoundedIcon sx={{ "[dir=rtl] &": { transform: "scaleX(-1)" } }} />}
                        sx={{ mt: 2.5, borderRadius: "12px", fontWeight: 800, px: 3 }}
                    >
                        {sending ? form.sending : form.send}
                    </Button>
                </Box>
            </CardContent>
        </Card>
    );
}
