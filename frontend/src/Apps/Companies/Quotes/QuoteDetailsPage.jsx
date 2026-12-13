// src/Apps/Companies/Quotes/QuoteDetailsPage.jsx
//
// /services-companies/quotes/:id — one quote request.
//   The client: the quotes received (price, delay, what is included, the
//   written quote), messages with each company, accept / decline; then the
//   chosen company's phone, "Work done", rating; cancel or post it again.
//   A company: the request, its own quote (send, change, withdraw), the
//   messages; once chosen: the client's phone, "Work done", rating.
// API: /api/company/quotes/:id ... (live with "company:update")

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Avatar, Badge, Box, Button, Chip, CircularProgress, Divider, InputAdornment, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import EventRoundedIcon from "@mui/icons-material/EventRounded";
import PaidRoundedIcon from "@mui/icons-material/PaidRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PlacesMap from "../../../Components/Places/PlacesMap";
import useCompanyLive from "../useCompanyLive";
import CompanyLogo from "../Components/CompanyLogo";
import VerifiedBadge from "../Components/VerifiedBadge";
import RatingLine from "../Components/RatingLine";
import ContactButtons from "../Components/ContactButtons";
import QuoteChat, { QuoteChatDialog } from "../Components/QuoteChat";
import useQuoteThreads from "../Components/useQuoteThreads";
import CancelDialog from "../Components/CancelDialog";
import RateDialog from "../Components/RateDialog";
import { CANCEL_REASONS, COLOR, categoryLabel, cityName, formatDate, langOf, money, quoteStatusLabel, quoteTone } from "../companyFormat";

const OFFER_PRICE_TYPES = ["fixed", "from", "hour", "day"];

function offerPrice(t, offer, lang) {
    const value = money(t, offer.price, lang);
    if (offer.priceType === "from") return t("companyApp.price.from", "From {{price}}", { price: value });
    if (offer.priceType === "hour") return t("companyApp.price.hour", "{{price}} / hour", { price: value });
    if (offer.priceType === "day") return t("companyApp.price.day", "{{price}} / day", { price: value });
    return value;
}

function Summary({ request }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    return (
        <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Chip size="small" sx={{ bgcolor: "tint.EDE9FE", color: "tintText.5B21B6", fontWeight: 700 }} label={categoryLabel(t, request.category)} />
                <Chip size="small" sx={{ bgcolor: quoteTone(request.status), color: "#fff", fontWeight: 700 }} label={quoteStatusLabel(t, request)} />
                {request.direct && <Chip size="small" variant="outlined" label={t("companyApp.quote.direct", "Sent to chosen companies")} />}
            </Stack>
            <Typography variant="h5" sx={{ fontWeight: 900, overflowWrap: "anywhere" }} dir="auto">{request.title}</Typography>
            <Typography sx={{ whiteSpace: "pre-line", overflowWrap: "anywhere", lineHeight: 1.7 }} dir="auto">{request.description}</Typography>
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: "wrap", color: "text.secondary" }}>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                    <PlaceRoundedIcon sx={{ fontSize: 18, color: COLOR }} />
                    <Typography variant="body2">{[request.address, cityName(request.city, lang)].filter(Boolean).join(", ")}</Typography>
                </Stack>
                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                    <EventRoundedIcon sx={{ fontSize: 18, color: COLOR }} />
                    <Typography variant="body2">
                        {request.when === "date" && request.date ? formatDate(request.date, lang, false) : request.when === "asap" ? t("companyApp.quote.asap", "As soon as possible") : t("companyApp.quote.flexible", "Flexible")}
                    </Typography>
                </Stack>
                {request.budget != null && (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                        <PaidRoundedIcon sx={{ fontSize: 18, color: COLOR }} />
                        <Typography variant="body2">{t("companyApp.quote.budgetShort", "Budget {{price}}", { price: money(t, request.budget, lang) })}</Typography>
                    </Stack>
                )}
            </Stack>
            {request.images?.length > 0 && (
                <Stack direction="row" spacing={1} sx={{ overflowX: "auto" }}>
                    {request.images.map((path) => (
                        <Box key={path} component="a" href={getImageUrl(path)} target="_blank" rel="noopener noreferrer">
                            <Box component="img" src={getImageUrl(path)} alt="" sx={{ width: 120, height: 90, objectFit: "cover", borderRadius: 2 }} />
                        </Box>
                    ))}
                </Stack>
            )}
        </Stack>
    );
}

/** The company's own quote: send, change, withdraw. */
function MyQuoteForm({ request, onSaved }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const mine = request.myOffer;
    const [form, setForm] = useState({ price: mine?.price ?? "", priceType: mine?.priceType || "fixed", delayDays: mine?.delayDays ?? "", validDays: mine?.validDays ?? 15, message: mine?.message || "" });
    const [file, setFile] = useState(null);
    const [busy, setBusy] = useState(false);
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState("");
    const input = useRef(null);
    const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

    const send = async () => {
        try {
            setBusy(true);
            setErrors({});
            setMessage("");
            const body = new FormData();
            body.append("data", JSON.stringify(form));
            if (file) body.append("image", file);
            await axiosInstance.put(`/company/quotes/${request.id}/offer`, body);
            setFile(null);
            onSaved();
        } catch (requestError) {
            setErrors(requestError.response?.data?.errors || {});
            setMessage(requestError.response?.data?.message || t("companyApp.offer.failed", "Unable to send your quote."));
        } finally {
            setBusy(false);
        }
    };
    const withdraw = async () => {
        try {
            setBusy(true);
            await axiosInstance.delete(`/company/quotes/${request.id}/offer`);
            onSaved();
        } catch (requestError) {
            setMessage(requestError.response?.data?.message || "");
        } finally {
            setBusy(false);
        }
    };

    if (mine?.status === "declined") return <Alert severity="info">{t("companyApp.offer.declined", "The client declined your quote.")}</Alert>;
    if (request.status !== "open") return mine ? <Alert severity="info">{t("companyApp.offer.closed", "This request is closed: the client chose another company, or it ended.")}</Alert> : null;

    return (
        <Stack spacing={1.5}>
            {mine?.status === "pending" && <Alert severity="success">{t("companyApp.offer.sent", "Your quote is sent: {{price}}. You can change it until the client chooses.", { price: money(t, mine.price, lang) })}</Alert>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0,1fr))" }, gap: 1.5 }}>
                <TextField type="number" required label={t("companyApp.offer.price", "Your price")} value={form.price} onChange={set("price")} error={Boolean(errors.price)} helperText={errors.price} slotProps={{ input: { endAdornment: <InputAdornment position="end">{t("companyApp.currency", "MAD")}</InputAdornment> } }} />
                <TextField select label={t("companyApp.offer.priceType", "Price is")} value={form.priceType} onChange={set("priceType")}>
                    {OFFER_PRICE_TYPES.map((value) => (
                        <MenuItem key={value} value={value}>{t(`companyApp.priceTypes.${value}`, { fixed: "Fixed price", from: "From", hour: "Per hour", day: "Per day" }[value])}</MenuItem>
                    ))}
                </TextField>
                <TextField type="number" label={t("companyApp.offer.delay", "Can start in (days)")} value={form.delayDays} onChange={set("delayDays")} error={Boolean(errors.delayDays)} helperText={errors.delayDays} />
                <TextField type="number" label={t("companyApp.offer.valid", "Quote valid (days)")} value={form.validDays} onChange={set("validDays")} />
                <TextField
                    required
                    multiline
                    minRows={4}
                    label={t("companyApp.offer.message", "What is included")}
                    placeholder={t("companyApp.offer.messageHint", "Work, materials, number of people, duration, guarantee, payment conditions…")}
                    value={form.message}
                    onChange={set("message")}
                    error={Boolean(errors.message)}
                    helperText={errors.message}
                    slotProps={{ htmlInput: { maxLength: 1500 } }}
                    sx={{ gridColumn: "1 / -1" }}
                />
            </Box>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: { sm: "center" } }}>
                <Button size="small" variant="outlined" startIcon={<AttachFileRoundedIcon />} onClick={() => input.current?.click()}>
                    {file ? file.name : mine?.attachment ? t("companyApp.offer.changeFile", "Change the quote photo") : t("companyApp.offer.file", "Photo of your written quote (optional)")}
                </Button>
                <Box sx={{ flex: 1 }} />
                {mine?.status === "pending" && (
                    <Button color="error" disabled={busy} onClick={withdraw}>{t("companyApp.offer.withdraw", "Withdraw")}</Button>
                )}
                <Button variant="contained" color="secondary" startIcon={<SendRoundedIcon />} disabled={busy} onClick={send}>
                    {mine?.status === "pending" ? t("companyApp.offer.update", "Update my quote") : t("companyApp.offer.send", "Send my quote")}
                </Button>
            </Stack>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => setFile(event.target.files?.[0] || null)} />
            {message && <Alert severity="error">{message}</Alert>}
        </Stack>
    );
}

export default function QuoteDetailsPage() {
    const { id } = useParams();
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const location = useLocation();
    const [request, setRequest] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [chat, setChat] = useState(null);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [rateOpen, setRateOpen] = useState(false);
    const reached = location.state?.reached;

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get(`/company/quotes/${id}`);
            setRequest(data.request);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyApp.quote.notFound", "Request not found."));
        }
    }, [id, t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useCompanyLive((payload) => payload.type !== "chat:message" && load(), { match: (payload) => payload.requestId === id, pollMs: 60000 });
    const isClient = request?.role === "client";
    const { threads, reload: reloadThreads } = useQuoteThreads(id, Boolean(isClient));
    const unreadOf = (companyId) => threads.find((thread) => thread.companyId === companyId)?.unread || 0;

    const act = async (call) => {
        try {
            setBusy(true);
            setError("");
            await call();
            await load();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("companyApp.actions.failed", "Something went wrong, try again."));
        } finally {
            setBusy(false);
        }
    };

    if (!request && error) return <Box sx={pagePaddingSx}><Alert severity="error">{error}</Alert></Box>;
    if (!request) return <Box sx={{ display: "grid", placeItems: "center", minHeight: 320 }}><CircularProgress color="secondary" /></Box>;

    const role = request.role;
    const offerCompanies = new Set((request.offers || []).map((offer) => offer.companyId));
    const otherThreads = threads.filter((thread) => !offerCompanies.has(thread.companyId));
    const canCancel = (request.status === "open" && role === "client") || (request.status === "accepted" && ["client", "chosen"].includes(role));

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1100, mx: "auto" }}>
            <Button startIcon={<ArrowBackRoundedIcon sx={{ transform: i18n.dir?.() === "rtl" ? "scaleX(-1)" : "none" }} />} onClick={() => navigate(role === "client" ? "/services-companies/my-quotes" : "/services-companies/board")} sx={{ mb: 1.5 }}>
                {role === "client" ? t("companyApp.nav.myQuotes", "My quote requests") : t("companyApp.nav.board", "Quote requests for me")}
            </Button>
            {reached != null && role === "client" && request.status === "open" && (
                <Alert severity={reached ? "success" : "warning"} sx={{ mb: 2 }}>
                    {reached ? t("companyApp.quote.reached", "Sent to {{count}} companies. You get a notification for each quote.", { count: reached }) : t("companyApp.quote.reachedNone", "No company of this category works in this city yet. Your request stays open: new companies see it.")}
                </Alert>
            )}
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "7fr 5fr" }, gap: 2, alignItems: "start" }}>
                <Stack spacing={2}>
                    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                        <Summary request={request} />
                        {request.client && role !== "client" && (
                            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mt: 2 }}>
                                <Avatar src={request.client.profileImage ? getImageUrl(request.client.profileImage) : undefined} sx={{ width: 36, height: 36 }}>{request.client.name?.charAt(0)}</Avatar>
                                <Box>
                                    <Typography sx={{ fontWeight: 700 }}>{request.client.name}</Typography>
                                    <RatingLine rating={request.client.rating} />
                                </Box>
                            </Stack>
                        )}
                        {request.status === "open" && <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>{t("companyApp.quote.openUntil", "Open for quotes until {{date}}.", { date: formatDate(request.expiresAt, lang) })}</Typography>}
                        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 2 }}>
                            {canCancel && <Button color="error" variant="outlined" disabled={busy} onClick={() => setCancelOpen(true)}>{t("companyApp.quote.cancel", "Cancel the request")}</Button>}
                            {role === "client" && ["expired", "cancelled"].includes(request.status) && (
                                <Button variant="contained" color="secondary" startIcon={<ReplayRoundedIcon />} disabled={busy} onClick={() => act(async () => {
                                    const { data } = await axiosInstance.post(`/company/quotes/${request.id}/repost`);
                                    navigate(`/services-companies/quotes/${data.requestId}`, { state: { reached: data.reached } });
                                })}>
                                    {t("companyApp.quote.repost", "Post it again")}
                                </Button>
                            )}
                        </Stack>
                    </Paper>
                    {request.lat != null && (
                        <Paper variant="outlined" sx={{ borderRadius: "16px", overflow: "hidden" }}>
                            <PlacesMap height={220} line={false} legend={false} places={[{ lat: request.lat, lng: request.lng, color: COLOR, pin: true, label: request.city }]} />
                        </Paper>
                    )}
                </Stack>

                <Stack spacing={2}>
                    {/* CLIENT: the chosen company */}
                    {role === "client" && request.company && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", borderColor: COLOR }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("companyApp.quote.chosen", "Your company")}</Typography>
                            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", cursor: "pointer" }} onClick={() => navigate(`/services-companies/${request.company.id}`)}>
                                <CompanyLogo company={request.company} size={48} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                        <Typography sx={{ fontWeight: 800 }} noWrap>{request.company.name}</Typography>
                                        {request.company.verified && <VerifiedBadge iconOnly />}
                                    </Stack>
                                    <RatingLine rating={request.company.rating} />
                                </Box>
                            </Stack>
                            {request.price != null && <Chip color="secondary" sx={{ mt: 1.5, fontWeight: 800 }} label={money(t, request.price, lang)} />}
                            {request.contact && <Box sx={{ mt: 1.5 }}><ContactButtons contact={request.contact} /></Box>}
                            {request.status === "accepted" && (
                                <Button fullWidth variant="contained" color="success" startIcon={<TaskAltRoundedIcon />} sx={{ mt: 2 }} disabled={busy} onClick={() => act(() => axiosInstance.post(`/company/quotes/${request.id}/done`))}>
                                    {t("companyApp.quote.markDone", "The work is done")}
                                </Button>
                            )}
                            {request.status === "done" && !request.rated && (
                                <Button fullWidth variant="outlined" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>{t("companyApp.rate.company", "Rate the company")}</Button>
                            )}
                            <Divider sx={{ my: 2 }} />
                            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("companyApp.chat.with", "Messages with {{name}}", { name: request.company.name })}</Typography>
                            <QuoteChat requestId={request.id} companyId={request.company.id} onRead={reloadThreads} />
                        </Paper>
                    )}

                    {/* CLIENT: the quotes */}
                    {role === "client" && request.status === "open" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("companyApp.quote.offers", "Quotes received ({{count}})", { count: request.offers?.length || 0 })}</Typography>
                            {!request.offers?.length && <Typography sx={{ color: "text.secondary" }}>{t("companyApp.quote.noOffer", "No quote yet: companies usually answer within a day.")}</Typography>}
                            <Stack spacing={1.5}>
                                {(request.offers || []).map((offer) => (
                                    <Paper key={offer.id} variant="outlined" sx={{ p: 1.5, borderRadius: "14px", opacity: offer.status === "declined" ? 0.55 : 1 }}>
                                        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", cursor: "pointer" }} onClick={() => navigate(`/services-companies/${offer.company.id}`)}>
                                            <CompanyLogo company={offer.company} size={40} />
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                                                    <Typography sx={{ fontWeight: 800 }} noWrap>{offer.company.name}</Typography>
                                                    {offer.company.verified && <VerifiedBadge iconOnly />}
                                                </Stack>
                                                <RatingLine rating={offer.company.rating} done={offer.company.completedQuotes} />
                                            </Box>
                                            <Typography sx={{ fontWeight: 900, color: COLOR, whiteSpace: "nowrap" }}>{offerPrice(t, offer, lang)}</Typography>
                                        </Stack>
                                        <Typography variant="body2" sx={{ mt: 1, whiteSpace: "pre-line", overflowWrap: "anywhere" }} dir="auto">{offer.message}</Typography>
                                        <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1, flexWrap: "wrap" }}>
                                            {offer.delayDays != null && <Chip size="small" variant="outlined" label={offer.delayDays === 0 ? t("companyApp.offer.today", "Can start today") : t("companyApp.offer.inDays", "Starts in {{count}} days", { count: offer.delayDays })} />}
                                            <Chip size="small" variant="outlined" label={t("companyApp.offer.validFor", "Valid {{count}} days", { count: offer.validDays })} />
                                            {offer.attachment && <Chip size="small" clickable component="a" href={getImageUrl(offer.attachment)} target="_blank" rel="noopener noreferrer" icon={<AttachFileRoundedIcon />} label={t("companyApp.offer.seeFile", "Written quote")} />}
                                        </Stack>
                                        {offer.status === "pending" ? (
                                            <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: "wrap" }}>
                                                <Button size="small" variant="contained" color="secondary" startIcon={<CheckRoundedIcon />} disabled={busy} onClick={() => act(() => axiosInstance.post(`/company/quotes/${request.id}/offers/${offer.id}/accept`))}>
                                                    {t("companyApp.offer.accept", "Accept")}
                                                </Button>
                                                <Badge color="error" badgeContent={unreadOf(offer.companyId)} overlap="rectangular">
                                                    <Button size="small" variant="outlined" startIcon={<ChatBubbleOutlineRoundedIcon />} onClick={() => setChat({ companyId: offer.companyId, name: offer.company.name })}>
                                                        {t("companyApp.chat.write", "Write")}
                                                    </Button>
                                                </Badge>
                                                <Button size="small" color="inherit" startIcon={<CloseRoundedIcon />} disabled={busy} onClick={() => act(() => axiosInstance.post(`/company/quotes/${request.id}/offers/${offer.id}/decline`))}>
                                                    {t("companyApp.offer.decline", "Decline")}
                                                </Button>
                                            </Stack>
                                        ) : (
                                            <Typography variant="caption" sx={{ display: "block", mt: 1, color: "text.secondary" }}>{t("companyApp.offer.youDeclined", "You declined this quote.")}</Typography>
                                        )}
                                    </Paper>
                                ))}
                            </Stack>
                            {otherThreads.length > 0 && (
                                <Box sx={{ mt: 2 }}>
                                    <Typography variant="subtitle2" sx={{ mb: 1 }}>{t("companyApp.chat.others", "Other messages")}</Typography>
                                    {otherThreads.map((thread) => (
                                        <Button key={thread.companyId} size="small" startIcon={<ChatBubbleOutlineRoundedIcon />} onClick={() => setChat({ companyId: thread.companyId, name: thread.name })}>
                                            {thread.name} {thread.unread ? `(${thread.unread})` : ""}
                                        </Button>
                                    ))}
                                </Box>
                            )}
                        </Paper>
                    )}

                    {/* COMPANY */}
                    {role === "company" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px" }}>
                            <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{t("companyApp.offer.title", "Your quote")}</Typography>
                            <MyQuoteForm key={request.myOffer?.updatedAt || "new"} request={request} onSaved={load} />
                            <Divider sx={{ my: 2 }} />
                            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("companyApp.chat.withClient", "Talk with the client")}</Typography>
                            <QuoteChat requestId={request.id} />
                        </Paper>
                    )}
                    {role === "chosen" && (
                        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: "16px", borderColor: COLOR }}>
                            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("companyApp.offer.won", "The client chose your quote")}</Typography>
                            {request.price != null && <Chip color="secondary" sx={{ fontWeight: 800, mb: 1.5 }} label={money(t, request.price, lang)} />}
                            {request.contact && <ContactButtons contact={request.contact} />}
                            {request.status === "accepted" && (
                                <Button fullWidth variant="contained" color="success" startIcon={<TaskAltRoundedIcon />} sx={{ mt: 2 }} disabled={busy} onClick={() => act(() => axiosInstance.post(`/company/quotes/${request.id}/done`))}>
                                    {t("companyApp.quote.markDone", "The work is done")}
                                </Button>
                            )}
                            {request.status === "done" && !request.rated && (
                                <Button fullWidth variant="outlined" startIcon={<StarRoundedIcon />} sx={{ mt: 2 }} onClick={() => setRateOpen(true)}>{t("companyApp.rate.client", "Rate the client")}</Button>
                            )}
                            <Divider sx={{ my: 2 }} />
                            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t("companyApp.chat.withClient", "Talk with the client")}</Typography>
                            <QuoteChat requestId={request.id} />
                        </Paper>
                    )}
                </Stack>
            </Box>

            <QuoteChatDialog open={Boolean(chat)} requestId={request.id} companyId={chat?.companyId} name={chat?.name} onClose={() => setChat(null)} onRead={reloadThreads} />
            <CancelDialog
                open={cancelOpen}
                busy={busy}
                reasons={CANCEL_REASONS}
                title={t("companyApp.quote.cancelTitle", "Cancel this request?")}
                onClose={() => setCancelOpen(false)}
                onConfirm={(reason) => act(async () => {
                    await axiosInstance.post(`/company/quotes/${request.id}/cancel`, { reason });
                    setCancelOpen(false);
                })}
            />
            <RateDialog
                open={rateOpen}
                url={`/company/quotes/${request.id}/review`}
                title={role === "client" ? t("companyApp.rate.company", "Rate the company") : t("companyApp.rate.client", "Rate the client")}
                subtitle={request.title}
                onClose={() => setRateOpen(false)}
                onDone={() => {
                    setRateOpen(false);
                    load();
                }}
            />
        </Box>
    );
}
