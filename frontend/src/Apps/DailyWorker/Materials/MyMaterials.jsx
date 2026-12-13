// src/Apps/DailyWorker/Materials/MyMaterials.jsx
// /daily-worker/materials/mine — everything I do in the material market:
//   listings  my material for sale / rent (with waiting requests)
//   wanted    my wanted ads (with waiting offers)
//   sent      buy / rent requests and offers I sent (contact when accepted)
// ?tab=wanted | sent opens that tab. Also embedded in "My publications"
// (embedded: no page header, `section` picks the list).

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Badge, Box, Button, Chip, Divider, Skeleton, Stack, Tab, Tabs, Typography } from "@mui/material";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import PersonSearchOutlinedIcon from "@mui/icons-material/PersonSearchOutlined";

import axiosInstance from "../../../api/axiosInstance";
import getImageUrl from "../../../utils/getImageUrl";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import ContactButtons from "../Components/ContactButtons";
import { cityName, fullName } from "../workerFormat";
import MaterialCard from "./MaterialCard";
import WantedCard from "./WantedCard";
import {
    REQUEST_COLORS,
    conditionLabel,
    formatDay,
    langOf,
    materialGridSx,
    money,
    offerPriceText,
    offerStatusLabel,
    requestStatusLabel,
    requestSummary,
    useMaterialOptions,
} from "./materialFormat";

const TABS = ["listings", "wanted", "sent"];

/** One request (to buy / rent a listing) or offer (on a wanted ad) I sent. */
function SentItem({ item, onOpen }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const isOffer = item.type === "offer";
    const target = isOffer ? item.wanted : item.material;
    const other = isOffer ? item.wanted.poster : item.seller;
    const image = getImageUrl(target.images?.[0]?.path);
    const status = item.status;
    return (
        <Box sx={{ p: 2, borderRadius: 3, border: "1px solid", borderColor: status === "accepted" ? "success.light" : "divider", bgcolor: "background.paper" }}>
            <Stack direction="row" spacing={2} sx={{ alignItems: "flex-start" }}>
                <Box
                    onClick={onOpen}
                    sx={{ width: 88, height: 66, borderRadius: 2, bgcolor: isOffer ? "tint.EEF2FF" : "neutral.200", flexShrink: 0, cursor: "pointer", overflow: "hidden", display: "grid", placeItems: "center", color: "#818CF8" }}
                >
                    {image ? <Box component="img" src={image} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : isOffer ? <PersonSearchOutlinedIcon /> : null}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                        <Chip size="small" variant="outlined" label={isOffer ? t("workersApp.materials.mine.myOffer", "My offer") : t("workersApp.materials.mine.myRequest", "My request")} />
                        <Typography sx={{ fontWeight: 800, cursor: "pointer" }} onClick={onOpen}>
                            {target.title}
                        </Typography>
                        <Chip size="small" color={REQUEST_COLORS[status]} label={isOffer ? offerStatusLabel(t, status) : requestStatusLabel(t, status)} sx={{ fontWeight: 700 }} />
                    </Stack>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {[fullName(other), cityName(target.city, lang), formatDay(item.createdAt, lang)].filter(Boolean).join(" · ")}
                    </Typography>
                    <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 600 }}>
                        {isOffer
                            ? `${offerPriceText(t, item, lang)} · ${conditionLabel(t, item.condition)}`
                            : `${requestSummary(t, item, target, lang)}${item.total ? ` · ${money(item.total, lang)}` : ""}`}
                    </Typography>
                    {status === "accepted" && (
                        <Box sx={{ mt: 1.25 }}>
                            <ContactButtons contact={other?.contact} size="small" />
                        </Box>
                    )}
                </Box>
            </Stack>
        </Box>
    );
}

function Empty({ icon, title, hint, action }) {
    return (
        <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
            {icon}
            <Typography variant="h6" sx={{ color: "text.primary" }}>
                {title}
            </Typography>
            {hint && <Typography>{hint}</Typography>}
            {action}
        </Stack>
    );
}

export default function MyMaterials({ embedded = false, section } = {}) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const tab = section || (TABS.includes(params.get("tab")) ? params.get("tab") : "listings");
    const { options } = useMaterialOptions();

    const [listings, setListings] = useState(null);
    const [wanted, setWanted] = useState(null);
    const [sent, setSent] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            axiosInstance.get("/workers/materials/mine"),
            axiosInstance.get("/workers/materials/wanted/mine"),
            axiosInstance.get("/workers/materials/requests/mine"),
            axiosInstance.get("/workers/materials/wanted/offers/mine"),
        ])
            .then(([mine, ads, requests, offers]) => {
                if (cancelled) return;
                setListings(mine.data.items || []);
                setWanted(ads.data.items || []);
                setSent(
                    [...(requests.data.items || []).map((item) => ({ ...item, type: "request" })), ...(offers.data.items || []).map((item) => ({ ...item, type: "offer" }))].sort(
                        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
                    )
                );
            })
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("workersApp.materials.mine.error", "Unable to load your material.")));
        return () => {
            cancelled = true;
        };
    }, [t]);

    const loading = listings === null && !error;
    const waitingListings = (listings || []).reduce((sum, item) => sum + (item.counts?.pending || 0), 0);
    const waitingOffers = (wanted || []).reduce((sum, item) => sum + (item.counts?.pending || 0), 0);
    const skeletons = (height) => Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={height} sx={{ borderRadius: 4 }} />);

    const content = (
        <>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

            {tab === "listings" && (
                <>
                    <Box sx={materialGridSx}>
                        {loading
                            ? skeletons(340)
                            : (listings || []).map((material) => (
                                  <MaterialCard
                                      key={material.id}
                                      material={material}
                                      options={options}
                                      showStatus
                                      onClick={() => navigate(`/daily-worker/materials/${material.id}`)}
                                      footer={
                                          <>
                                              <Divider />
                                              <Stack direction="row" spacing={1} sx={{ px: 2, py: 1.25, alignItems: "center", justifyContent: "space-between" }}>
                                                  <Typography variant="body2" sx={{ color: material.counts?.pending ? "warning.dark" : "text.secondary", fontWeight: material.counts?.pending ? 700 : 400 }}>
                                                      {material.counts?.pending
                                                          ? t("workersApp.materials.owner.pending", "{{count}} waiting", { count: material.counts.pending })
                                                          : t("workersApp.materials.mine.noWaiting", "No request waiting")}
                                                  </Typography>
                                                  <Typography variant="caption" sx={{ color: "text.secondary", flexShrink: 0, whiteSpace: "nowrap" }}>
                                                      {t("workersApp.materials.owner.views", "{{count}} views", { count: material.views || 0 })}
                                                  </Typography>
                                              </Stack>
                                          </>
                                      }
                                  />
                              ))}
                    </Box>
                    {!loading && listings?.length === 0 && (
                        <Empty
                            icon={<Inventory2OutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />}
                            title={t("workersApp.materials.mine.empty", "You have no listing yet")}
                            hint={t("workersApp.materials.mine.emptyHint", "A tool you don't use, leftover tiles, scaffolding: sell it or rent it out.")}
                            action={
                                <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/materials/new")}>
                                    {t("workersApp.materials.fab", "Sell or rent out")}
                                </Button>
                            }
                        />
                    )}
                </>
            )}

            {tab === "wanted" && (
                <>
                    <Box sx={materialGridSx}>
                        {loading
                            ? skeletons(300)
                            : (wanted || []).map((ad) => (
                                  <WantedCard
                                      key={ad.id}
                                      wanted={ad}
                                      options={options}
                                      onClick={() => navigate(`/daily-worker/materials/wanted/${ad.id}`)}
                                      footer={
                                          <>
                                              <Divider />
                                              <Typography variant="body2" sx={{ px: 2, py: 1.25, color: ad.counts?.pending ? "warning.dark" : "text.secondary", fontWeight: ad.counts?.pending ? 700 : 400 }}>
                                                  {ad.counts?.pending
                                                      ? t("workersApp.materials.mine.offersWaiting", "{{count}} offer(s) waiting", { count: ad.counts.pending })
                                                      : t("workersApp.materials.mine.offersTotal", "{{count}} offer(s)", { count: ad.counts?.offers || 0 })}
                                              </Typography>
                                          </>
                                      }
                                  />
                              ))}
                    </Box>
                    {!loading && wanted?.length === 0 && (
                        <Empty
                            icon={<PersonSearchOutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />}
                            title={t("workersApp.materials.mine.noWanted", "You have no wanted ad")}
                            hint={t("workersApp.materials.wanted.emptyHint", "Can't find the material you need? Post a wanted ad: owners near you are notified.")}
                            action={
                                <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/materials/wanted/new")}>
                                    {t("workersApp.materials.wanted.post", "Post a wanted ad")}
                                </Button>
                            }
                        />
                    )}
                </>
            )}

            {tab === "sent" && (
                <Stack spacing={1.5}>
                    {loading
                        ? skeletons(110)
                        : (sent || []).map((item) => (
                              <SentItem
                                  key={`${item.type}-${item.id}`}
                                  item={item}
                                  onOpen={() => navigate(item.type === "offer" ? `/daily-worker/materials/wanted/${item.wantedId}` : `/daily-worker/materials/${item.materialId}`)}
                              />
                          ))}
                    {!loading && sent?.length === 0 && (
                        <Empty
                            icon={<ShoppingBagOutlinedIcon sx={{ fontSize: 52, color: "text.disabled" }} />}
                            title={t("workersApp.materials.mine.noSent", "You have not sent any request or offer")}
                            action={<Button onClick={() => navigate("/daily-worker/materials")}>{t("workersApp.materials.mine.browse", "Browse the material market")}</Button>}
                        />
                    )}
                </Stack>
            )}
        </>
    );

    if (embedded) return content;

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)" }}>
            <Box sx={pagePaddingSx}>
                <PageHeader
                    icon={<Inventory2OutlinedIcon />}
                    title={t("workersApp.materials.mine.title", "My material")}
                    subtitle={t("workersApp.materials.mine.subtitleAll", "Your listings, your wanted ads, and the requests and offers you sent.")}
                    action={
                        <Stack direction="row" spacing={1}>
                            <Button variant="outlined" onClick={() => navigate("/daily-worker/materials/wanted/new")}>
                                {t("workersApp.materials.wanted.post", "Post a wanted ad")}
                            </Button>
                            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => navigate("/daily-worker/materials/new")}>
                                {t("workersApp.materials.fab", "Sell or rent out")}
                            </Button>
                        </Stack>
                    }
                />
                <Tabs
                    value={tab}
                    onChange={(_, value) => setParams(value === "listings" ? {} : { tab: value }, { replace: true })}
                    variant="scrollable"
                    scrollButtons="auto"
                    allowScrollButtonsMobile
                    sx={{ mt: 2, mb: 3, bgcolor: "background.paper", borderRadius: 3, border: "1px solid", borderColor: "divider", "& .MuiTab-root": { minHeight: 52, textTransform: "none", fontWeight: 600 } }}
                >
                    <Tab
                        value="listings"
                        icon={<Badge color="error" badgeContent={waitingListings} max={99}><ForumOutlinedIcon /></Badge>}
                        iconPosition="start"
                        label={t("workersApp.materials.mine.listings", "My listings ({{count}})", { count: listings?.length || 0 })}
                    />
                    <Tab
                        value="wanted"
                        icon={<Badge color="error" badgeContent={waitingOffers} max={99}><PersonSearchOutlinedIcon /></Badge>}
                        iconPosition="start"
                        label={t("workersApp.materials.mine.wanted", "My wanted ads ({{count}})", { count: wanted?.length || 0 })}
                    />
                    <Tab value="sent" icon={<ShoppingBagOutlinedIcon />} iconPosition="start" label={t("workersApp.materials.mine.sentAll", "Requests & offers sent ({{count}})", { count: sent?.length || 0 })} />
                </Tabs>
                {content}
            </Box>
        </Box>
    );
}
