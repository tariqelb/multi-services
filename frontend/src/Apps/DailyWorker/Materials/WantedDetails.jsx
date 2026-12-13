// src/Apps/DailyWorker/Materials/WantedDetails.jsx
// /daily-worker/materials/wanted/:id — a wanted ad.
//   Owners of the material: send an offer (sidebar).
//   Poster: the offers below (accept / decline; accepted ones show the
//           owner's number), and a panel to edit, mark found, close, delete.
//   ?offer=<id> (from a notification) highlights that offer.

import { useEffect, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Typography } from "@mui/material";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import EventOutlinedIcon from "@mui/icons-material/EventOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import LocalOfferOutlinedIcon from "@mui/icons-material/LocalOfferOutlined";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { useFlashState, useGoBack } from "../../../Components/navigation/navHistory";
import { DescriptionText, DetailsBackButton, DetailsContainer, DetailsLayout, DetailsSection, FactGrid, MediaGallery, SidebarCard } from "../../../Components/ui/DetailsKit";
import WorkerAvatar from "../Components/WorkerAvatar";
import ContactButtons from "../Components/ContactButtons";
import { cityName, fullName } from "../workerFormat";
import {
    REQUEST_COLORS,
    WANTED_KIND_COLORS,
    WANTED_STATUS_COLORS,
    budgetText,
    categoryLabel,
    conditionLabel,
    formatDay,
    langOf,
    neededText,
    offerPriceText,
    offerStatusLabel,
    useMaterialOptions,
    wantedKindLabel,
    wantedState,
    wantedStatusLabel,
} from "./materialFormat";
import WantedOfferPanel from "./WantedOfferPanel";

function OfferCard({ offer, wanted, highlighted, busy, onAnswer }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [found, setFound] = useState(wanted.quantity <= 1);
    const seller = offer.seller;
    const open = wanted.status === "open" && !wanted.expired;

    return (
        <Box
            id={`offer-${offer.id}`}
            sx={{
                p: 2,
                borderRadius: 3,
                border: "2px solid",
                borderColor: highlighted ? "primary.main" : "divider",
                bgcolor: highlighted ? "#EFF6FF" : offer.status === "accepted" ? "#F0FDF4" : "background.paper",
                opacity: ["declined", "cancelled"].includes(offer.status) ? 0.7 : 1,
                scrollMarginTop: 96,
            }}
        >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                <WorkerAvatar src={seller?.profileImage} name={fullName(seller)} size={44} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Typography sx={{ fontWeight: 800 }}>{fullName(seller)}</Typography>
                        <Chip size="small" color={REQUEST_COLORS[offer.status]} label={offerStatusLabel(t, offer.status)} sx={{ fontWeight: 700 }} />
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {formatDay(offer.createdAt, lang)}
                        </Typography>
                    </Stack>
                    <Typography sx={{ mt: 0.5, fontWeight: 800, color: "primary.main" }}>
                        {offerPriceText(t, offer, lang)}
                        <Typography component="span" variant="body2" sx={{ color: "text.secondary", fontWeight: 600 }}>
                            {" · "}
                            {offer.kind === "rent" ? t("workersApp.materials.offer.rentOut", "I rent it out") : t("workersApp.materials.offer.sell", "I sell it")} · {conditionLabel(t, offer.condition)}
                            {offer.delivery ? ` · ${t("workersApp.materials.offer.canDeliver", "I can deliver")}` : ""}
                        </Typography>
                    </Typography>
                    {offer.message && (
                        <Typography variant="body2" sx={{ mt: 1, whiteSpace: "pre-line", color: "text.secondary" }}>
                            “{offer.message}”
                        </Typography>
                    )}
                    {offer.material && (
                        <Button
                            size="small"
                            component={RouterLink}
                            to={`/daily-worker/materials/${offer.material.id}`}
                            startIcon={
                                offer.material.images?.[0]?.path ? (
                                    <Box component="img" src={getImageUrl(offer.material.images[0].path)} alt="" sx={{ width: 28, height: 28, borderRadius: 1, objectFit: "cover" }} />
                                ) : (
                                    <HandymanOutlinedIcon />
                                )
                            }
                            sx={{ mt: 1, textTransform: "none" }}
                        >
                            {t("workersApp.materials.offer.seeListing", "See the listing: {{title}}", { title: offer.material.title })}
                        </Button>
                    )}
                    {offer.status === "pending" && onAnswer && (
                        <Stack spacing={1} sx={{ mt: 1.5 }}>
                            {open && (
                                <FormControlLabel
                                    control={<Checkbox size="small" checked={found} onChange={(event) => setFound(event.target.checked)} />}
                                    label={<Typography variant="body2">{t("workersApp.materials.wanted.markFound", "I found what I need (close the ad)")}</Typography>}
                                />
                            )}
                            <Stack direction="row" spacing={1}>
                                <Button variant="contained" color="success" startIcon={<CheckRoundedIcon />} disabled={busy} onClick={() => onAnswer(offer, "accept", found)}>
                                    {t("workersApp.materials.owner.accept", "Accept and share my number")}
                                </Button>
                                <Button color="error" startIcon={<CloseRoundedIcon />} disabled={busy} onClick={() => onAnswer(offer, "decline")}>
                                    {t("workersApp.materials.owner.decline", "Decline")}
                                </Button>
                            </Stack>
                        </Stack>
                    )}
                    {offer.status === "accepted" && (
                        <Box sx={{ mt: 1.5 }}>
                            <ContactButtons contact={seller?.contact} size="small" />
                        </Box>
                    )}
                </Box>
            </Stack>
        </Box>
    );
}

function PosterPanel({ wanted, busy, onStatus, onDelete }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [confirm, setConfirm] = useState(false);
    const state = wantedState(wanted);
    const pending = (wanted.offers || []).filter((offer) => offer.status === "pending").length;

    return (
        <SidebarCard>
            <Typography sx={{ fontWeight: 800, fontSize: "1.25rem", color: "tintText.0F766E" }}>{budgetText(t, wanted, lang)}</Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", my: 2 }}>
                <Chip color={WANTED_STATUS_COLORS[state]} label={wantedStatusLabel(t, state)} sx={{ fontWeight: 700 }} />
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {t("workersApp.materials.owner.views", "{{count}} views", { count: wanted.views || 0 })}
                    {pending ? ` · ${t("workersApp.materials.owner.pending", "{{count}} waiting", { count: pending })}` : ""}
                </Typography>
            </Stack>
            {state === "open" && (
                <Typography variant="caption" sx={{ display: "block", color: "text.secondary", mb: 1.5 }}>
                    {t("workersApp.materials.wanted.openUntil", "Open until {{date}}. {{count}} owners were notified.", { date: formatDay(wanted.expiresAt, lang), count: wanted.notifiedCount || 0 })}
                </Typography>
            )}
            <Stack spacing={1}>
                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate(`/daily-worker/materials/wanted/${wanted.id}/edit`)}>
                    {t("workersApp.materials.wanted.edit", "Edit the ad")}
                </Button>
                {state === "open" ? (
                    <>
                        <Button variant="outlined" startIcon={<DoneAllRoundedIcon />} disabled={busy} onClick={() => onStatus("found")}>
                            {t("workersApp.materials.wanted.found", "I found it")}
                        </Button>
                        <Button variant="outlined" startIcon={<CloseRoundedIcon />} disabled={busy} onClick={() => onStatus("closed")}>
                            {t("workersApp.materials.wanted.close", "Close the ad")}
                        </Button>
                    </>
                ) : (
                    <Button variant="outlined" startIcon={<ReplayRoundedIcon />} disabled={busy} onClick={() => onStatus("open")}>
                        {t("workersApp.materials.wanted.reopen", "Open again for 30 days")}
                    </Button>
                )}
                <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={busy} onClick={() => setConfirm(true)}>
                    {t("workersApp.materials.owner.delete", "Delete")}
                </Button>
            </Stack>
            <Dialog open={confirm} onClose={() => setConfirm(false)}>
                <DialogTitle>{t("workersApp.materials.wanted.deleteTitle", "Delete this ad?")}</DialogTitle>
                <DialogContent>{t("workersApp.materials.wanted.deleteText", "Its offers are deleted. Owners still waiting are told.")}</DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirm(false)}>{t("workersApp.form.cancel", "Cancel")}</Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => {
                            setConfirm(false);
                            onDelete();
                        }}
                    >
                        {t("workersApp.materials.owner.delete", "Delete")}
                    </Button>
                </DialogActions>
            </Dialog>
        </SidebarCard>
    );
}

export default function WantedDetails() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const focusOffer = params.get("offer");
    const goBack = useGoBack("/daily-worker/materials/wanted");
    const flash = useFlashState();
    const { options } = useMaterialOptions();

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [busy, setBusy] = useState(false);
    const [version, setVersion] = useState(0);
    const [notice, setNotice] = useState(() =>
        location.state?.posted
            ? t("workersApp.materials.wanted.posted", "Your ad is posted. Owners of this material near you are notified.")
            : flash?.updated
              ? t("workersApp.materials.wanted.updated", "Your ad is updated.")
              : ""
    );

    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/workers/materials/wanted/${id}`)
            .then(({ data: response }) => !cancelled && (setData(response), setError("")))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.materials.wanted.loadError", "Unable to load this ad.")));
        return () => {
            cancelled = true;
        };
    }, [id, version, location.key, t]);

    useEffect(() => {
        if (!data || !focusOffer) return;
        const element = document.getElementById(`offer-${focusOffer}`);
        if (element) setTimeout(() => element.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    }, [data, focusOffer]);

    if (error) {
        return (
            <DetailsContainer>
                <DetailsBackButton onClick={() => goBack()} label={t("workersApp.details.back", "Back")} />
                <Alert severity="error">{error}</Alert>
            </DetailsContainer>
        );
    }
    if (!data) {
        return (
            <DetailsContainer>
                <Stack sx={{ alignItems: "center", py: 10 }}>
                    <CircularProgress />
                </Stack>
            </DetailsContainer>
        );
    }

    const { wanted, role, myListings } = data;
    const isOwner = role === "owner";
    const offers = wanted.offers || [];
    const state = wantedState(wanted);
    const reload = () => setVersion((value) => value + 1);

    const run = async (action, fallback) => {
        setBusy(true);
        setActionError("");
        try {
            await action();
        } catch (requestError) {
            setNotice("");
            setActionError(requestError.response?.data?.message || fallback);
        } finally {
            setBusy(false);
        }
    };
    const changeStatus = (status) =>
        run(async () => {
            await axiosInstance.patch(`/workers/materials/wanted/${wanted.id}/status`, { status });
            reload();
        }, t("workersApp.materials.owner.statusError", "Unable to change the status."));
    const remove = () =>
        run(async () => {
            await axiosInstance.delete(`/workers/materials/wanted/${wanted.id}`);
            navigate("/daily-worker/materials/mine?tab=wanted", { replace: true });
        }, t("workersApp.materials.owner.deleteError", "Unable to delete this listing."));
    const answer = (offer, action, found = false) =>
        run(async () => {
            await axiosInstance.patch(`/workers/materials/wanted/${wanted.id}/offers/${offer.id}`, { action, found });
            setNotice(
                action === "accept"
                    ? t("workersApp.materials.owner.acceptedNotice", "Accepted: {{name}} received your number. You can call now.", { name: fullName(offer.seller) })
                    : t("workersApp.materials.offer.declinedNotice", "Offer declined.")
            );
            reload();
        }, t("workersApp.materials.owner.answerError", "Unable to answer this request."));

    const facts = [
        { icon: <HandymanOutlinedIcon />, label: t("workersApp.materials.form.category", "Category"), value: categoryLabel(options, wanted, lang, t) },
        { icon: <VerifiedOutlinedIcon />, label: t("workersApp.materials.wanted.conditionShort", "Condition accepted"), value: wanted.conditions.length ? wanted.conditions.map((value) => conditionLabel(t, value)).join(", ") : t("workersApp.materials.wanted.anyCondition", "Any") },
        { icon: <Inventory2OutlinedIcon />, label: t("workersApp.materials.details.quantity", "Quantity"), value: wanted.quantity > 1 ? String(wanted.quantity) : "" },
        { icon: <EventOutlinedIcon />, label: t("workersApp.materials.wanted.when", "When"), value: neededText(t, wanted, lang) },
        { icon: <LocalShippingOutlinedIcon />, label: t("workersApp.materials.filters.delivery", "Delivery"), value: wanted.delivery ? t("workersApp.materials.wanted.deliveryNeeded", "Needed") : "" },
        { icon: <PlaceOutlinedIcon />, label: t("workersApp.filters.city", "City"), value: [wanted.neighborhood, cityName(wanted.city, lang)].filter(Boolean).join(", ") },
    ];

    const main = (
        <>
            {wanted.images?.length > 0 && <MediaGallery images={wanted.images.map((image) => getImageUrl(image.path))} alt={wanted.title} />}
            <DetailsSection>
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 1 }}>
                    <Chip size="small" icon={<PersonSearchOutlinedIcon sx={{ color: "#fff !important" }} />} label={wantedKindLabel(t, wanted.kind)} sx={{ fontWeight: 700, bgcolor: WANTED_KIND_COLORS[wanted.kind], color: "#fff" }} />
                    {state !== "open" && <Chip size="small" color={WANTED_STATUS_COLORS[state]} label={wantedStatusLabel(t, state)} sx={{ fontWeight: 700 }} />}
                </Stack>
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800, fontSize: { xs: "1.5rem", md: "1.9rem" }, overflowWrap: "anywhere" }}>
                    {wanted.title}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 1 }}>
                    <WorkerAvatar src={wanted.poster?.profileImage} name={fullName(wanted.poster)} size={28} />
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {t("workersApp.materials.wanted.postedBy", "Posted by {{name}} on {{date}}", { name: fullName(wanted.poster), date: formatDay(wanted.createdAt, lang) })}
                    </Typography>
                </Stack>
                {wanted.description && (
                    <Box sx={{ mt: 2 }}>
                        <DescriptionText>{wanted.description}</DescriptionText>
                    </Box>
                )}
            </DetailsSection>
            <DetailsSection title={t("workersApp.materials.wanted.detailsTitle", "What is needed")} icon={<PersonSearchOutlinedIcon />}>
                <FactGrid items={facts} minWidth={180} />
            </DetailsSection>
            {(isOwner || role === "admin") && (
                <DetailsSection
                    title={t("workersApp.materials.wanted.offers", "Offers")}
                    subtitle={offers.length ? t("workersApp.materials.wanted.offersCount", "{{count}} offer(s)", { count: offers.length }) : t("workersApp.materials.wanted.noOffers", "No offer yet. You are notified as soon as someone has it.")}
                    icon={<LocalOfferOutlinedIcon />}
                >
                    <Stack spacing={1.5}>
                        {offers.map((offer) => (
                            <OfferCard key={offer.id} offer={offer} wanted={wanted} highlighted={offer.id === focusOffer} busy={busy} onAnswer={isOwner ? answer : null} />
                        ))}
                    </Stack>
                </DetailsSection>
            )}
        </>
    );

    const sidebar = isOwner ? (
        <PosterPanel wanted={wanted} busy={busy} onStatus={changeStatus} onDelete={remove} />
    ) : role === "admin" ? (
        <SidebarCard>
            <Typography sx={{ fontWeight: 800 }}>{fullName(wanted.poster)}</Typography>
        </SidebarCard>
    ) : (
        <WantedOfferPanel
            key={`${wanted.myOffer?.id || "new"}-${wanted.myOffer?.status || ""}`}
            wanted={wanted}
            role={role}
            myListings={myListings}
            onChanged={(message) => {
                setNotice(message || "");
                reload();
            }}
        />
    );

    return (
        <DetailsContainer>
            <DetailsBackButton onClick={() => goBack()} label={t("workersApp.details.back", "Back")} />
            {notice && (
                <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice("")}>
                    {notice}
                </Alert>
            )}
            {actionError && (
                <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError("")}>
                    {actionError}
                </Alert>
            )}
            <DetailsLayout main={main} sidebar={sidebar} />
        </DetailsContainer>
    );
}
