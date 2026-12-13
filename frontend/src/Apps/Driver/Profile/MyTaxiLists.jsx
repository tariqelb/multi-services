// src/Apps/Driver/Profile/MyTaxiLists.jsx
// Lists used by "My profile" and "My publications" (Taxi):
//   kind="trips"     shared trips I drive        GET /driver/trips/mine
//   kind="bookings"  shared trips I joined       GET /driver/trips/joined
//   kind="requests"  my taxi requests (client)   GET /driver/requests/mine (active + history)
//   kind="driven"    rides I drove (driver)      GET /driver/rides/driving?scope=history

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Skeleton, Stack, Typography } from "@mui/material";
import AddRoadRoundedIcon from "@mui/icons-material/AddRoadRounded";
import NearMeRoundedIcon from "@mui/icons-material/NearMeRounded";

import axiosInstance from "../../../api/axiosInstance";
import RideListItem from "../Components/RideListItem";
import TripCard from "../Trips/TripCard";
import { fullName } from "../driverFormat";

const SOURCES = {
    trips: { load: () => axiosInstance.get("/driver/trips/mine").then(({ data }) => data.trips) },
    bookings: { load: () => axiosInstance.get("/driver/trips/joined").then(({ data }) => data.trips) },
    requests: {
        load: async () => {
            const [active, history] = await Promise.all([
                axiosInstance.get("/driver/requests/mine", { params: { scope: "active" } }),
                axiosInstance.get("/driver/requests/mine", { params: { scope: "history" } }),
            ]);
            const seen = new Set();
            return [...active.data.requests, ...history.data.requests].filter((item) => !seen.has(item.id) && seen.add(item.id));
        },
    },
    driven: { load: () => axiosInstance.get("/driver/rides/driving", { params: { scope: "history" } }).then(({ data }) => data.rides) },
};

export default function MyTaxiList({ kind }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [items, setItems] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        SOURCES[kind]
            .load()
            .then((list) => !cancelled && setItems(list))
            .catch((requestError) => !cancelled && setError(requestError.response?.data?.message || t("driverApp.actions.failed", "Something went wrong. Please try again.")));
        return () => {
            cancelled = true;
        };
    }, [kind, t]);

    if (error) return <Alert severity="error">{error}</Alert>;
    if (!items) return <Stack spacing={1.5}>{[0, 1, 2].map((index) => <Skeleton key={index} variant="rounded" height={96} sx={{ borderRadius: 3 }} />)}</Stack>;

    if (!items.length) {
        const empty = {
            trips: [t("driverApp.trips.emptyMine", "You have not posted a trip yet"), t("driverApp.trips.post", "Post a trip"), "/driver/trips/new", <AddRoadRoundedIcon key="i" />],
            bookings: [t("driverApp.trips.emptyJoined", "You have not booked a trip yet"), t("driverApp.trips.tabFind", "Find a trip"), "/driver/trips", null],
            requests: [t("driverApp.rides.emptyHistory", "No past ride yet"), t("driverApp.banner.ask", "Ask for a taxi"), "/driver/request", <NearMeRoundedIcon key="i" />],
            driven: [t("driverApp.requests.emptyHistory", "No ride yet."), t("driverApp.nav.requests", "Ride requests"), "/driver/requests", null],
        }[kind];
        return (
            <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 5, px: 2, border: "1px dashed var(--ms-CBD5E1)", borderRadius: 3 }}>
                <Typography sx={{ fontWeight: 700 }}>{empty[0]}</Typography>
                <Button variant="contained" startIcon={empty[3]} onClick={() => navigate(empty[2])}>{empty[1]}</Button>
            </Stack>
        );
    }

    if (kind === "trips" || kind === "bookings") {
        return (
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: 2 }}>
                {items.map((trip) => <TripCard key={trip.id} trip={trip} onClick={() => navigate(`/driver/trips/${trip.id}`)} />)}
            </Box>
        );
    }
    return (
        <Stack spacing={1.5}>
            {items.map((request) => (
                <RideListItem
                    key={request.id}
                    request={request}
                    onClick={() => navigate(`/driver/rides/${request.id}`)}
                    extra={
                        kind === "requests" && request.driver ? (
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{t("driverApp.rides.driver", "Driver: {{name}}", { name: fullName(request.driver) })}</Typography>
                        ) : kind === "driven" && request.client ? (
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{request.client.name}</Typography>
                        ) : null
                    }
                />
            ))}
        </Stack>
    );
}
