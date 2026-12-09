// src/Apps/Transporter/Trips/MyBookingsPage.jsx
// /transporter/bookings — my bookings on return trips: waiting for the
// transporter, accepted (open the transport), refused or closed.
// API: GET /api/transporter/trips/bookings

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Card, CardActionArea, Chip, Skeleton, Stack, Tab, Tabs, Typography } from "@mui/material";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import PageHeader from "../../../Components/ui/PageHeader";
import useTransporterLive from "../useTransporterLive";
import TransporterAvatar from "../Components/TransporterAvatar";
import { BOOKING_COLORS, bookingStatusLabel, cityName, fullName, kg, langOf, money, serviceLabel, tripDateText } from "../transporterFormat";

const GROUPS = { waiting: ["pending"], accepted: ["accepted"], closed: ["refused", "cancelled", "expired"] };

export default function MyBookingsPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [bookings, setBookings] = useState(null);
    const [error, setError] = useState("");
    const [tab, setTab] = useState("waiting");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/transporter/trips/bookings");
            setBookings(data.bookings);
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("transporterApp.trips.loadFailed", "Unable to load the trips."));
            setBookings([]);
        }
    }, [t]);
    useEffect(() => {
        (async () => {
            await load();
        })();
    }, [load]);
    useTransporterLive(() => load(), { match: (payload) => String(payload.type || "").startsWith("booking:") || String(payload.type || "").startsWith("trip:") });

    const shown = (bookings || []).filter((item) => GROUPS[tab].includes(item.status));
    const count = (key) => (bookings || []).filter((item) => GROUPS[key].includes(item.status)).length;

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 1000, mx: "auto" }}>
            <PageHeader
                icon={<ConfirmationNumberOutlinedIcon />}
                title={t("transporterApp.nav.bookings", "My bookings")}
                subtitle={t("transporterApp.trips.bookingsSubtitle", "Places you asked for on return trips. Accepted ones become a transport you follow step by step.")}
                action={<Button variant="contained" startIcon={<SwapHorizRoundedIcon />} onClick={() => navigate("/transporter/trips")}>{t("transporterApp.trips.find", "Find a trip")}</Button>}
            />
            <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" allowScrollButtonsMobile sx={{ my: 2, borderBottom: "1px solid", borderColor: "divider" }}>
                <Tab value="waiting" label={`${t("transporterApp.trips.tabWaiting", "Waiting")} (${count("waiting")})`} />
                <Tab value="accepted" label={`${t("transporterApp.trips.tabAccepted", "Accepted")} (${count("accepted")})`} />
                <Tab value="closed" label={`${t("transporterApp.trips.tabClosed", "Refused and closed")} (${count("closed")})`} />
            </Tabs>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Stack spacing={1.5}>
                {!bookings
                    ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={96} sx={{ borderRadius: 3 }} />)
                    : shown.map((item) => {
                          const color = BOOKING_COLORS[item.status];
                          return (
                              <Card key={item.id} variant="outlined" sx={{ borderRadius: "14px", borderInlineStart: `4px solid ${color}` }}>
                                  <CardActionArea onClick={() => navigate(item.status === "accepted" && item.requestId ? `/transporter/requests/${item.requestId}` : `/transporter/trips/${item.tripId}`)} sx={{ p: 2 }}>
                                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                                          {item.trip?.transporter && <TransporterAvatar person={item.trip.transporter} size={42} />}
                                          <Box sx={{ flex: 1, minWidth: 0 }}>
                                              <Typography sx={{ fontWeight: 800 }} noWrap>
                                                  {cityName(item.fromCity, lang)} → {cityName(item.toCity, lang)}
                                              </Typography>
                                              <Typography variant="body2" sx={{ color: "text.secondary" }} noWrap>
                                                  {[item.trip ? tripDateText(t, item.trip, lang) : "", serviceLabel(t, item.category), item.weightKg ? kg(t, item.weightKg, lang) : "", item.trip?.transporter ? fullName(item.trip.transporter) : ""].filter(Boolean).join(" · ")}
                                              </Typography>
                                              {item.answer && <Typography variant="body2" sx={{ mt: 0.5, fontStyle: "italic" }} noWrap>“{item.answer}”</Typography>}
                                          </Box>
                                          <Box sx={{ textAlign: "end", flexShrink: 0 }}>
                                              <Chip size="small" label={bookingStatusLabel(t, item.status)} sx={{ fontWeight: 800, bgcolor: `${color}1A`, color }} />
                                              {item.price != null && <Typography sx={{ fontWeight: 800, mt: 0.5 }}>{money(t, item.price, lang)}</Typography>}
                                          </Box>
                                      </Stack>
                                  </CardActionArea>
                              </Card>
                          );
                      })}
            </Stack>
            {bookings && !shown.length && (
                <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 6, color: "text.secondary" }}>
                    <Typography>{t("transporterApp.trips.noBookingHere", "No booking here.")}</Typography>
                    <Button variant="outlined" startIcon={<SwapHorizRoundedIcon />} onClick={() => navigate("/transporter/trips")}>
                        {t("transporterApp.trips.find", "Find a trip")}
                    </Button>
                </Stack>
            )}
        </Box>
    );
}
