// src/Apps/DailyWorker/ExternalProfiles/ExternalProfileCard.jsx
//
// Card of a worker profile published on another website (live search and
// "All profiles"). A click opens the profile on its website. Contact details
// are never copied: the visitor contacts the worker there.

import { useTranslation } from "react-i18next";
import { Stack, Typography } from "@mui/material";
import EngineeringOutlinedIcon from "@mui/icons-material/EngineeringOutlined";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import TravelExploreRoundedIcon from "@mui/icons-material/TravelExploreRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import HandymanOutlinedIcon from "@mui/icons-material/HandymanOutlined";

import ListingCard, { CardBadge } from "../../../Components/ui/ListingCard";
import { cityName } from "../workerFormat";
import { langOf } from "../workerOptions";
import { externalPriceText, externalTradeLabel } from "./externalProfileFormat";

export default function ExternalProfileCard({ listing, options, onOpen, showMatch = false }) {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const trade = externalTradeLabel(t, options, listing, lang);
    const viaEngine = listing.foundWith === "search-engine";
    const published = listing.publishedAt && !Number.isNaN(new Date(listing.publishedAt).getTime()) ? new Date(listing.publishedAt) : null;
    const hasRating = listing.rating !== null && listing.rating !== undefined;

    return (
        <ListingCard
            onClick={() => onOpen(listing)}
            image={listing.imageUrl}
            // Some websites refuse to show their pictures on other sites.
            imageReferrerPolicy="no-referrer"
            imageAlt={listing.title}
            emptyIcon={<EngineeringOutlinedIcon />}
            topBadges={
                <>
                    {trade && <CardBadge tone="primary" label={trade} />}
                    {hasRating && (
                        <CardBadge
                            tone="dark"
                            icon={<StarRoundedIcon />}
                            label={listing.reviewCount ? `${listing.rating} (${listing.reviewCount})` : String(listing.rating)}
                        />
                    )}
                </>
            }
            bottomBadges={
                <CardBadge
                    tone="light"
                    icon={viaEngine ? <TravelExploreRoundedIcon /> : <LanguageRoundedIcon />}
                    label={listing.sourceName || listing.sourceDomain}
                />
            }
            meta={
                viaEngine
                    ? t("externalSearch.viaEngine", "Via search engine")
                    : published
                      ? published.toLocaleDateString(lang === "ar" ? "ar-MA" : lang === "fr" ? "fr-FR" : "en-GB")
                      : listing.sourceDomain
            }
            metaEnd={
                <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "primary.main", flexShrink: 0 }} title={listing.sourceDomain}>
                    <Typography variant="caption" sx={{ fontWeight: 700 }} noWrap>
                        {t("externalSearch.open", "Open")}
                    </Typography>
                    <OpenInNewRoundedIcon sx={{ fontSize: 15 }} />
                </Stack>
            }
            title={listing.title || trade}
            location={[listing.neighborhood, cityName(listing.city, lang)].filter(Boolean).join(", ")}
            features={[listing.tradeText && listing.tradeText !== trade && { icon: <HandymanOutlinedIcon />, label: listing.tradeText }].filter(Boolean)}
            featureRows={1}
            price={externalPriceText(t, listing, lang)}
            priceNote={showMatch && !listing.exactMatch ? t("workerExternal.card.partialMatch", "Trade or city not stated on the website") : " "}
        />
    );
}
