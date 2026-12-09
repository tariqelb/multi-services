// src/Apps/Companies/Components/CompanyCard.jsx
// A company in the directory: cover, logo, name, verified, category, city,
// tagline, its first services, open now, "from" price, on the map.

import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Box, Card, CardActionArea, Chip, Stack, Typography } from "@mui/material";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";

import getImageUrl from "../../../utils/getImageUrl";
import CompanyLogo from "./CompanyLogo";
import VerifiedBadge from "./VerifiedBadge";
import OpenNowChip from "../../../Components/Business/OpenNowChip";
import SaveCompanyButton from "./SaveCompanyButton";
import { COLOR, categoryLabel, cityName, langOf, money } from "../companyFormat";

export default function CompanyCard({ company }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const cover = company.cover?.path;

    return (
        <Card variant="outlined" sx={{ borderRadius: "18px", height: "100%", transition: "box-shadow .2s, transform .2s", "&:hover": { boxShadow: "0 12px 28px rgba(15,23,42,.10)", transform: "translateY(-2px)" } }}>
            <CardActionArea onClick={() => navigate(`/services-companies/${company.id}`)} sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                <Box sx={{ position: "relative", height: 96, background: cover ? `center / cover no-repeat url(${getImageUrl(cover)})` : `linear-gradient(135deg, ${COLOR}, #A78BFA)` }}>
                    <Box sx={{ position: "absolute", top: 8, insetInlineEnd: 8 }}>
                        <SaveCompanyButton companyId={company.id} />
                    </Box>
                    <Box sx={{ position: "absolute", bottom: -26, insetInlineStart: 14 }}>
                        <CompanyLogo company={company} size={56} />
                    </Box>
                </Box>
                <Box sx={{ p: 2, pt: 4, flex: 1, display: "flex", flexDirection: "column", gap: 0.75 }}>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: "1.02rem" }} noWrap>{company.name}</Typography>
                        {company.verified && <VerifiedBadge iconOnly />}
                    </Stack>
                    <Typography variant="body2" sx={{ color: COLOR, fontWeight: 700 }} noWrap>{categoryLabel(t, company.category)}</Typography>
                    {company.tagline && (
                        <Typography variant="body2" sx={{ color: "text.secondary", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                            {company.tagline}
                        </Typography>
                    )}
                    <Box sx={{ flex: 1 }} />
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary" }}>
                        <PlaceRoundedIcon sx={{ fontSize: 16 }} />
                        <Typography variant="caption" noWrap>{cityName(company.baseCity, lang)}</Typography>
                    </Stack>
                    {company.serviceTitles?.length > 0 && (
                        <Typography variant="caption" sx={{ color: "text.primary", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                            {company.serviceTitles.join(" · ")}
                        </Typography>
                    )}
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                        <OpenNowChip open={company.openNow} />
                        {company.priceFrom != null && <Chip size="small" variant="outlined" label={t("companyApp.price.from", "From {{price}}", { price: money(t, company.priceFrom, lang) })} />}
                        {company.onMap && <Chip size="small" color="secondary" variant="outlined" icon={<MapRoundedIcon />} label={t("companyApp.card.onMap", "On the map")} />}
                    </Stack>
                </Box>
            </CardActionArea>
        </Card>
    );
}
