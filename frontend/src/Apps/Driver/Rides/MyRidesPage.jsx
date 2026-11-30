// src/Apps/Driver/Rides/MyRidesPage.jsx
// /driver/rides — my taxi requests and rides (client): active and history.

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, Skeleton, Stack, Tab, Tabs, Typography } from "@mui/material";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";

import axiosInstance from "../../../api/axiosInstance";
import PageHeader from "../../../Components/ui/PageHeader";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import RideListItem from "../Components/RideListItem";
import useDriverLive from "../useDriverLive";
import { fullName } from "../driverFormat";

export default function MyRidesPage() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const scope = params.get("scope") === "history" ? "history" : "active";
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = useCallback(async () => {
        try {
            const { data } = await axiosInstance.get("/driver/requests/mine", { params: { scope } });
            setRequests(data.requests);
            setError("");
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("driverApp.rides.error", "Unable to load your rides."));
        } finally {
            setLoading(false);
        }
    }, [scope, t]);

    useEffect(() => {
        (async () => {
            setLoading(true);
            await load();
        })();
    }, [load]);
    useDriverLive(load, { pollMs: scope === "active" ? 30000 : 0 });

    return (
        <Box component="main" sx={{ ...pagePaddingSx, maxWidth: 980, mx: "auto" }}>
            <PageHeader
                icon={<ReceiptLongRoundedIcon />}
                title={t("driverApp.rides.title", "My rides")}
                subtitle={t("driverApp.rides.subtitle", "Your taxi requests, the prices received and your rides.")}
                action={<Button variant="contained" startIcon={<NearMeRoundedIcon />} onClick={() => navigate("/driver/request")}>{t("driverApp.banner.ask", "Ask for a taxi")}</Button>}
            />
            <Tabs value={scope} onChange={(_, value) => setParams(value === "history" ? { scope: value } : {})} sx={{ mb: 2 }}>
                <Tab value="active" label={t("driverApp.rides.active", "Active")} />
                <Tab value="history" label={t("driverApp.rides.history", "History")} />
            </Tabs>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Stack spacing={1.5}>
                {loading
                    ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} variant="rounded" height={96} sx={{ borderRadius: 3 }} />)
                    : requests.map((request) => (
                          <RideListItem
                              key={request.id}
                              request={request}
                              onClick={() => navigate(`/driver/rides/${request.id}`)}
                              extra={request.driver ? <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("driverApp.rides.driver", "Driver: {{name}}", { name: fullName(request.driver) })}</Typography> : null}
                              badge={
                                  request.status === "open" ? (
                                      <Chip size="small" color={request.offersCount ? "success" : "default"} label={t("driverApp.rides.prices", "{{count}} price(s)", { count: request.offersCount || 0 })} />
                                  ) : null
                              }
                          />
                      ))}
            </Stack>
            {!loading && !requests.length && (
                <Stack spacing={1.5} sx={{ alignItems: "center", py: 8, textAlign: "center", color: "text.secondary" }}>
                    <Typography variant="h6" sx={{ color: "text.primary" }}>
                        {scope === "active" ? t("driverApp.rides.emptyActive", "No ride in progress") : t("driverApp.rides.emptyHistory", "No past ride yet")}
                    </Typography>
                    <Button variant="contained" startIcon={<NearMeRoundedIcon />} onClick={() => navigate("/driver/request")}>{t("driverApp.banner.ask", "Ask for a taxi")}</Button>
                </Stack>
            )}
        </Box>
    );
}
