// src/Apps/DailyWorker/Materials/MaterialDetails.jsx
// /daily-worker/materials/:id — one material.
//   Buyer:   photos, details, prices, and his buy / rent request (sidebar).
//   Seller:  the same, his requests below (accept / decline; accepted ones
//            show the buyer's number), and the status panel.
//   ?request=<id> (from a notification) highlights that request.

import { useEffect, useState } from "react";
import { Link as RouterLink, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    Stack,
    Typography,
} from "@mui/material";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import EventRepeatOutlinedIcon from "@mui/icons-material/EventRepeatOutlined";
import SavingsOutlinedIcon from "@mui/icons-material/SavingsOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import BookmarkAddedOutlinedIcon from "@mui/icons-material/BookmarkAddedOutlined";
import DoneAllRoundedIcon from "@mui/icons-material/DoneAllRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import { useFlashState, useGoBack } from "../../../Components/navigation/navHistory";
import { DescriptionText, DetailsBackButton, DetailsContainer, DetailsLayout, DetailsSection, FactGrid, MapLinkButton, MediaGallery, SidebarCard } from "../../../Components/ui/DetailsKit";
import WorkerAvatar from "../Components/WorkerAvatar";
import ContactButtons from "../Components/ContactButtons";
import { cityName, fullName } from "../workerFormat";
import {
    CONDITION_COLORS,
    REQUEST_COLORS,
    STATUS_COLORS,
    categoryLabel,
    conditionLabel,
    deliveryShort,
    formatDay,
    langOf,
    money,
    requestStatusLabel,
    requestSummary,
    statusLabel,
    unitsLabel,
    useMaterialOptions,
} from "./materialFormat";
import MaterialRequestPanel from "./MaterialRequestPanel";
import MaterialPrices from "./MaterialPrices";

function RequestCard({ request, material, highlighted, busy, onAnswer }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const [reserve, setReserve] = useState(material.quantity <= 1 || material.priceFor === "lot");
    const person = request.requester;

    return (
        <Box
            id={`request-${request.id}`}
            sx={{
                p: 2,
                borderRadius: 3,
                border: "2px solid",
                borderColor: highlighted ? "primary.main" : "divider",
                bgcolor: highlighted ? "#EFF6FF" : request.status === "accepted" ? "#F0FDF4" : "background.paper",
                opacity: ["declined", "cancelled"].includes(request.status) ? 0.7 : 1,
                scrollMarginTop: 96,
            }}
        >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
                <WorkerAvatar src={person?.profileImage} name={fullName(person)} size={44} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Typography sx={{ fontWeight: 800 }}>{fullName(person)}</Typography>
                        <Chip size="small" color={REQUEST_COLORS[request.status]} label={requestStatusLabel(t, request.status)} sx={{ fontWeight: 700 }} />
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>
                            {formatDay(request.createdAt, lang)}
                        </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 600 }}>
                        {requestSummary(t, request, material, lang)}
                    </Typography>
                    {request.total ? (
                        <Typography variant="body2" sx={{ color: "primary.main", fontWeight: 700 }}>
                            {t("workersApp.materials.request.total", "Estimated total: {{amount}}", { amount: money(request.total, lang) })}
                        </Typography>
                    ) : null}
                    {request.message && (
                        <Typography variant="body2" sx={{ mt: 1, whiteSpace: "pre-line", color: "text.secondary" }}>
                            “{request.message}”
                        </Typography>
                    )}

                    {request.status === "pending" && onAnswer && (
                        <Stack spacing={1} sx={{ mt: 1.5 }}>
                            {material.status === "available" && (
                                <FormControlLabel
                                    control={<Checkbox size="small" checked={reserve} onChange={(event) => setReserve(event.target.checked)} />}
                                    label={<Typography variant="body2">{t("workersApp.materials.owner.reserve", "Mark the material as reserved")}</Typography>}
                                />
                            )}
                            <Stack direction="row" spacing={1}>
                                <Button variant="contained" color="success" startIcon={<CheckRoundedIcon />} disabled={busy} onClick={() => onAnswer(request, "accept", reserve)}>
                                    {t("workersApp.materials.owner.accept", "Accept and share my number")}
                                </Button>
                                <Button color="error" startIcon={<CloseRoundedIcon />} disabled={busy} onClick={() => onAnswer(request, "decline")}>
                                    {t("workersApp.materials.owner.decline", "Decline")}
                                </Button>
                            </Stack>
                        </Stack>
                    )}
                    {request.status === "accepted" && (
                        <Box sx={{ mt: 1.5 }}>
                            <ContactButtons contact={person?.contact} size="small" />
                        </Box>
                    )}
                </Box>
            </Stack>
        </Box>
    );
}

function OwnerPanel({ material, busy, onStatus, onDelete }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [confirm, setConfirm] = useState(false);
    const pending = (material.requests || []).filter((request) => request.status === "pending").length;
    const actions = {
        available: [
            { to: "reserved", icon: <BookmarkAddedOutlinedIcon />, label: t("workersApp.materials.owner.markReserved", "Mark as reserved") },
            { to: "sold", icon: <DoneAllRoundedIcon />, label: material.forSale.enabled ? t("workersApp.materials.owner.markSold", "Mark as sold") : t("workersApp.materials.owner.markGone", "No longer available") },
            { to: "hidden", icon: <VisibilityOffOutlinedIcon />, label: t("workersApp.materials.owner.hide", "Hide from the market") },
        ],
        reserved: [
            { to: "available", icon: <ReplayRoundedIcon />, label: t("workersApp.materials.owner.markAvailable", "Available again") },
            { to: "sold", icon: <DoneAllRoundedIcon />, label: material.forSale.enabled ? t("workersApp.materials.owner.markSold", "Mark as sold") : t("workersApp.materials.owner.markGone", "No longer available") },
        ],
        sold: [{ to: "available", icon: <ReplayRoundedIcon />, label: t("workersApp.materials.owner.relist", "Publish again") }],
        hidden: [{ to: "available", icon: <VisibilityOutlinedIcon />, label: t("workersApp.materials.owner.show", "Show in the market") }],
    }[material.status] || [];

    return (
        <SidebarCard>
            <MaterialPrices material={material} />
            <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", my: 2 }}>
                <Chip color={STATUS_COLORS[material.status]} label={statusLabel(t, material.status)} sx={{ fontWeight: 700 }} />
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {t("workersApp.materials.owner.views", "{{count}} views", { count: material.views || 0 })}
                    {pending ? ` · ${t("workersApp.materials.owner.pending", "{{count}} waiting", { count: pending })}` : ""}
                </Typography>
            </Stack>
            <Stack spacing={1}>
                <Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => navigate(`/daily-worker/materials/${material.id}/edit`)}>
                    {t("workersApp.materials.owner.edit", "Edit the listing")}
                </Button>
                {actions.map((action) => (
                    <Button key={action.to} variant="outlined" startIcon={action.icon} disabled={busy} onClick={() => onStatus(action.to)}>
                        {action.label}
                    </Button>
                ))}
                <Button color="error" startIcon={<DeleteOutlineRoundedIcon />} disabled={busy} onClick={() => setConfirm(true)}>
                    {t("workersApp.materials.owner.delete", "Delete")}
                </Button>
            </Stack>
            {material.status === "sold" && (
                <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>
                    {t("workersApp.materials.owner.soldHint", "Buyers still waiting were told that it is no longer available.")}
                </Typography>
            )}

            <Dialog open={confirm} onClose={() => setConfirm(false)}>
                <DialogTitle>{t("workersApp.materials.owner.deleteTitle", "Delete this listing?")}</DialogTitle>
                <DialogContent>{t("workersApp.materials.owner.deleteText", "Its photos and requests are deleted. Buyers still waiting are told.")}</DialogContent>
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

export default function MaterialDetails() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const { id } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const focusRequest = params.get("request");
    const goBack = useGoBack("/daily-worker/materials");
    const flash = useFlashState();
    const { options } = useMaterialOptions();

    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [version, setVersion] = useState(0);
    const [actionError, setActionError] = useState("");
    const [notice, setNotice] = useState(() =>
        location.state?.posted
            ? t("workersApp.materials.details.posted", "Your material is published. You are notified of every request.")
            : flash?.updated
              ? t("workersApp.materials.details.updated", "Your listing is updated.")
              : ""
    );

    // Reload on a new visit of the same page (e.g. a notification click).
    useEffect(() => {
        let cancelled = false;
        axiosInstance
            .get(`/workers/materials/${id}`)
            .then(({ data: response }) => !cancelled && (setData(response), setError("")))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.materials.details.error", "Unable to load this listing.")));
        return () => {
            cancelled = true;
        };
    }, [id, version, location.key, t]);

    useEffect(() => {
        if (!data || !focusRequest) return;
        const element = document.getElementById(`request-${focusRequest}`);
        if (element) setTimeout(() => element.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    }, [data, focusRequest]);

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

    const { material, role } = data;
    const isOwner = role === "owner";
    const requests = material.requests || [];

    const changeStatus = async (status) => {
        setBusy(true);
        try {
            await axiosInstance.patch(`/workers/materials/${material.id}/status`, { status });
            setVersion((value) => value + 1);
        } catch (requestError) {
            setNotice("");
            setActionError(requestError.response?.data?.message || t("workersApp.materials.owner.statusError", "Unable to change the status."));
        } finally {
            setBusy(false);
        }
    };
    const remove = async () => {
        setBusy(true);
        try {
            await axiosInstance.delete(`/workers/materials/${material.id}`);
            navigate("/daily-worker/materials/mine", { replace: true });
        } catch (requestError) {
            setActionError(requestError.response?.data?.message || t("workersApp.materials.owner.deleteError", "Unable to delete this listing."));
            setBusy(false);
        }
    };
    const answer = async (request, action, reserve = false) => {
        setBusy(true);
        try {
            await axiosInstance.patch(`/workers/materials/${material.id}/requests/${request.id}`, { action, reserve });
            setNotice(
                action === "accept"
                    ? t("workersApp.materials.owner.acceptedNotice", "Accepted: {{name}} received your number. You can call now.", { name: fullName(request.requester) })
                    : t("workersApp.materials.owner.declinedNotice", "Request declined.")
            );
            setVersion((value) => value + 1);
        } catch (requestError) {
            setNotice("");
            setActionError(requestError.response?.data?.message || t("workersApp.materials.owner.answerError", "Unable to answer this request."));
        } finally {
            setBusy(false);
        }
    };

    const facts = [
        { icon: <HandymanOutlinedIcon />, label: t("workersApp.materials.form.category", "Category"), value: categoryLabel(options, material, lang, t) },
        { icon: <VerifiedOutlinedIcon />, label: t("workersApp.materials.form.condition", "Condition"), value: conditionLabel(t, material.condition) },
        { icon: <SellOutlinedIcon />, label: t("workersApp.materials.details.brand", "Brand / model"), value: [material.brand, material.model].filter(Boolean).join(" · ") },
        { icon: <Inventory2OutlinedIcon />, label: t("workersApp.materials.details.quantity", "Quantity"), value: material.quantity > 1 ? `${material.quantity}${material.priceFor === "lot" ? ` · ${t("workersApp.materials.details.soldAsLot", "as one lot")}` : ""}` : "" },
        {
            icon: <EventRepeatOutlinedIcon />,
            label: t("workersApp.materials.details.minRental", "Minimum rental"),
            value: material.forRent.enabled && material.forRent.minDuration > 1 ? unitsLabel(t, material.forRent.unit, material.forRent.minDuration) : "",
        },
        { icon: <SavingsOutlinedIcon />, label: t("workersApp.materials.details.deposit", "Deposit"), value: material.forRent.enabled && material.forRent.deposit ? money(material.forRent.deposit, lang) : "" },
        { icon: <LocalShippingOutlinedIcon />, label: t("workersApp.materials.filters.delivery", "Delivery"), value: [deliveryShort(t, material.delivery, lang), material.delivery.note].filter(Boolean).join(" · ") },
        { icon: <PlaceOutlinedIcon />, label: t("workersApp.filters.city", "City"), value: [material.neighborhood, cityName(material.city, lang)].filter(Boolean).join(", ") },
    ];

    const main = (
        <>
            {material.images?.length > 0 && <MediaGallery images={material.images.map((image) => getImageUrl(image.path))} alt={material.title} />}

            <DetailsSection>
                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mb: 1 }}>
                    {material.forSale.enabled && <Chip size="small" label={t("workersApp.materials.forSale", "For sale")} sx={{ fontWeight: 700, bgcolor: "#2563EB", color: "#fff" }} />}
                    {material.forRent.enabled && <Chip size="small" label={t("workersApp.materials.forRent", "For rent")} sx={{ fontWeight: 700, bgcolor: "#7C3AED", color: "#fff" }} />}
                    <Chip size="small" label={conditionLabel(t, material.condition)} variant="outlined" sx={{ fontWeight: 700, color: CONDITION_COLORS[material.condition], borderColor: CONDITION_COLORS[material.condition] }} />
                    {material.status !== "available" && <Chip size="small" color={STATUS_COLORS[material.status]} label={statusLabel(t, material.status)} sx={{ fontWeight: 700 }} />}
                </Stack>
                <Typography variant="h4" component="h1" sx={{ fontWeight: 800, fontSize: { xs: "1.5rem", md: "1.9rem" }, overflowWrap: "anywhere" }}>
                    {material.title}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                    {t("workersApp.materials.details.postedOn", "Published on {{date}}", { date: formatDay(material.createdAt, lang) })}
                </Typography>
                {material.description && (
                    <Box sx={{ mt: 2 }}>
                        <DescriptionText>{material.description}</DescriptionText>
                    </Box>
                )}
            </DetailsSection>

            <DetailsSection title={t("workersApp.materials.details.infoTitle", "Details")} icon={<HandymanOutlinedIcon />}>
                <FactGrid items={facts} minWidth={180} />
                {material.hasPrivateLocation && !material.address && !material.mapLink && (
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5, color: "text.secondary", alignItems: "center" }}>
                        <LockOutlinedIcon sx={{ fontSize: 18 }} />
                        <Typography variant="caption">{t("workersApp.materials.details.privateAddress", "The exact address is shared when the seller accepts your request.")}</Typography>
                    </Stack>
                )}
                {isOwner && (material.address || material.mapLink) && (
                    <Box sx={{ mt: 1.5 }}>
                        {material.address && (
                            <Typography variant="body2">
                                <strong>{t("workersApp.jobs.details.address", "Address")}:</strong> {material.address}
                            </Typography>
                        )}
                        {material.mapLink && <MapLinkButton href={material.mapLink} label={t("workersApp.details.openMap", "Open in Google Maps")} />}
                    </Box>
                )}
            </DetailsSection>

            {(isOwner || role === "admin") && (
                <DetailsSection
                    title={t("workersApp.materials.owner.requests", "Requests")}
                    subtitle={
                        requests.length
                            ? t("workersApp.materials.owner.requestsCount", "{{count}} request(s)", { count: requests.length })
                            : t("workersApp.materials.owner.noRequests", "No request yet. You are notified as soon as someone is interested.")
                    }
                    icon={<ForumOutlinedIcon />}
                >
                    <Stack spacing={1.5}>
                        {requests.map((request) => (
                            <RequestCard key={request.id} request={request} material={material} highlighted={request.id === focusRequest} busy={busy} onAnswer={isOwner ? answer : null} />
                        ))}
                    </Stack>
                </DetailsSection>
            )}
        </>
    );

    const seller = material.seller && !isOwner && (
        <SidebarCard>
            <Typography variant="overline" sx={{ color: "text.secondary" }}>
                {t("workersApp.materials.details.seller", "Seller")}
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mt: 0.5 }}>
                <WorkerAvatar src={material.seller.profileImage} name={fullName(material.seller)} size={48} />
                <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800 }} noWrap>
                        {fullName(material.seller)}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {cityName(material.city, lang)}
                    </Typography>
                </Box>
            </Stack>
            {material.workerProfileId && (
                <Button size="small" startIcon={<EngineeringOutlinedIcon />} component={RouterLink} to={`/daily-worker/${material.workerProfileId}`} sx={{ mt: 1.5 }}>
                    {t("workersApp.materials.details.workerProfile", "See his worker profile")}
                </Button>
            )}
        </SidebarCard>
    );

    const sidebar = isOwner ? (
        <OwnerPanel material={material} busy={busy} onStatus={changeStatus} onDelete={remove} />
    ) : role === "admin" ? (
        <SidebarCard>
            <MaterialPrices material={material} />
            <Typography sx={{ fontWeight: 800, mt: 2 }}>{fullName(material.seller)}</Typography>
        </SidebarCard>
    ) : (
        <Stack spacing={2}>
            <MaterialRequestPanel
                key={`${material.myRequest?.id || "new"}-${material.myRequest?.status || ""}`}
                material={material}
                role={role}
                onChanged={(_, message) => {
                    setNotice(message || "");
                    setVersion((value) => value + 1);
                }}
            />
            {seller}
        </Stack>
    );

    return (
        <DetailsContainer>
            <DetailsBackButton onClick={() => goBack()} label={t("workersApp.details.back", "Back")} share={{ type: "material", id: material.id, title: material.title }} />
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
