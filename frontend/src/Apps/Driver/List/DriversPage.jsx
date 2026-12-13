// src/Apps/Driver/List/DriversPage.jsx
//
// /driver — taxi drivers: banner (ask for a taxi, shared trips), then the
// list of drivers with filters kept in the address (?city=Agadir&online=true).

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Alert, Autocomplete, Box, Pagination, Skeleton, Stack, TextField, Typography } from "@mui/material";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";

import axiosInstance from "../../../api/axiosInstance";
import { pagePaddingSx } from "../../../Components/ui/PageContainer";
import { FilterChips, FilterGrid, FilterPanel, FilterSearch, FilterSelect, filterFieldSx } from "../../../Components/ui/FilterKit";
import moroccanCities from "../../../data/moroccanCities";
import DriverBanner from "../Components/DriverBanner";
import DriverCard from "../Components/DriverCard";
import { LANGUAGES, languageLabel, langOf } from "../driverFormat";

const PAGE_SIZE = 12;
const KEYS = ["q", "city", "area", "toCity", "online", "language", "ac", "favorites", "sort"];
const read = (params) => Object.fromEntries(KEYS.map((key) => [key, params.get(key) || ""]));

export default function DriversPage() {
    const { t, i18n } = useTranslation();
    const lang = langOf(i18n);
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const queryString = params.toString();
    const applied = read(params);
    const page = Math.max(1, Number(params.get("page")) || 1);

    const [q, setQ] = useState(applied.q);
    const [qSource, setQSource] = useState(applied.q);
    if (qSource !== applied.q) {
        setQSource(applied.q);
        setQ(applied.q);
    }
    const [data, setData] = useState({ drivers: [], pagination: { total: 0, totalPages: 1 } });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const listRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                setLoading(true);
                setError("");
                const query = Object.fromEntries(new URLSearchParams(queryString));
                const response = await axiosInstance.get("/driver/drivers", { params: { ...query, limit: PAGE_SIZE } });
                if (!cancelled) setData(response.data);
            } catch (requestError) {
                if (!cancelled) setError(requestError.response?.data?.message || t("driverApp.list.error", "Unable to load the drivers."));
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [queryString, t]);

    const apply = (patch) => {
        const next = new URLSearchParams();
        const values = { ...applied, ...patch };
        if (values.area !== "intercity") values.toCity = "";
        for (const key of KEYS) if (values[key]) next.set(key, values[key]);
        setParams(next);
    };
    const changePage = (_, value) => {
        const next = new URLSearchParams(params);
        if (value > 1) next.set("page", String(value));
        else next.delete("page");
        setParams(next);
        listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const cityOption = (value) => moroccanCities.find((city) => city.en === value) || null;
    const cityPicker = (key, label) => (
        <Autocomplete
            size="small"
            options={moroccanCities}
            value={cityOption(applied[key])}
            onChange={(_, option) => apply({ [key]: option?.en || "" })}
            getOptionLabel={(option) => (lang === "ar" ? option.ar || option.en : option.en)}
            isOptionEqualToValue={(option, value) => option.en === value.en}
            renderInput={(props) => <TextField {...props} label={label} sx={filterFieldSx} />}
        />
    );
    const activeCount = KEYS.filter((key) => key !== "sort" && applied[key]).length;
    const { drivers, pagination } = data;

    return (
        <Box component="main" sx={{ flex: 1, minWidth: 0, width: "100%", bgcolor: "background.default", minHeight: "calc(100vh - 4rem)", overflowX: "clip" }}>
            <DriverBanner />

            <Box ref={listRef} sx={{ ...pagePaddingSx, scrollMarginTop: 80 }}>
                <FilterPanel title={t("driverApp.list.filters", "Find a taxi driver")} activeCount={activeCount} onClear={() => setParams({})} clearLabel={t("driverApp.list.clear", "Clear")}>
                    <FilterChips
                        options={[
                            { value: "", label: t("driverApp.list.allAreas", "All drivers") },
                            { value: "city", label: t("driverApp.area.city", "Inside the city") },
                            { value: "intercity", label: t("driverApp.area.intercity", "City to city") },
                        ]}
                        value={applied.area}
                        onChange={(value) => apply({ area: value })}
                    />
                    <FilterSearch
                        value={q}
                        onChange={setQ}
                        onSubmit={() => apply({ q })}
                        submitLabel={t("driverApp.list.search", "Search")}
                        placeholder={t("driverApp.list.searchPlaceholder", "Name, taxi number, car… e.g. Dacia, 125")}
                        inputProps={{ maxLength: 80 }}
                    />
                    <FilterGrid min={190}>
                        {cityPicker("city", t("driverApp.list.city", "City"))}
                        {applied.area === "intercity" && cityPicker("toCity", t("driverApp.list.toCity", "Goes to"))}
                        <FilterSelect
                            label={t("driverApp.list.language", "Language")}
                            value={applied.language}
                            onChange={(value) => apply({ language: value })}
                            options={[{ value: "", label: t("driverApp.list.any", "Any") }, ...LANGUAGES.map((value) => ({ value, label: languageLabel(t, value) }))]}
                        />
                        <FilterSelect
                            label={t("driverApp.list.sort", "Sort by")}
                            value={applied.sort || "online"}
                            onChange={(value) => apply({ sort: value === "online" ? "" : value })}
                            options={[
                                { value: "online", label: t("driverApp.list.sortOnline", "Online first") },
                                { value: "rides", label: t("driverApp.list.sortRides", "Most rides") },
                                { value: "newest", label: t("driverApp.list.sortNewest", "Newest") },
                            ]}
                        />
                    </FilterGrid>
                    <FilterChips
                        multiple
                        options={[
                            { value: "online", label: t("driverApp.list.onlineNow", "Online now") },
                            { value: "ac", label: t("driverApp.list.ac", "Air conditioning") },
                            { value: "favorites", label: t("driverApp.favorites.filter", "My favourites") },
                        ]}
                        value={["online", "ac", "favorites"].filter((key) => applied[key])}
                        onChange={(values) =>
                            apply({ online: values.includes("online") ? "true" : "", ac: values.includes("ac") ? "true" : "", favorites: values.includes("favorites") ? "true" : "" })
                        }
                    />
                </FilterPanel>

                <Stack direction="row" sx={{ alignItems: "baseline", justifyContent: "space-between", mt: 3, mb: 2 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: "1.2rem", md: "1.45rem" } }}>
                        {t("driverApp.list.title", "Taxi drivers")}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "neutral.500" }}>
                        {t("driverApp.list.count", "{{count}} drivers", { count: pagination.total || 0 })}
                    </Typography>
                </Stack>

                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", lg: "repeat(3, minmax(0,1fr))" }, gap: { xs: 2, md: 2.5 } }}>
                    {loading
                        ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} variant="rounded" height={300} sx={{ borderRadius: 4 }} />)
                        : drivers.map((driver) => <DriverCard key={driver.id} driver={driver} onClick={() => navigate(`/driver/${driver.id}`)} />)}
                </Box>

                {!loading && !error && drivers.length === 0 && (
                    <Stack spacing={1} sx={{ alignItems: "center", textAlign: "center", py: 8, color: "text.secondary" }}>
                        <SearchOffRoundedIcon sx={{ fontSize: 52, color: "text.disabled" }} />
                        <Typography variant="h6" sx={{ color: "text.primary" }}>{t("driverApp.list.empty", "No taxi driver matches these filters")}</Typography>
                        <Typography>{t("driverApp.list.emptyHint", "Ask for a taxi anyway: the drivers of your city receive your request.")}</Typography>
                    </Stack>
                )}

                {pagination.totalPages > 1 && (
                    <Stack sx={{ alignItems: "center", mt: 4, mb: 8 }}>
                        <Pagination count={pagination.totalPages} page={Math.min(page, pagination.totalPages)} onChange={changePage} color="primary" shape="rounded" />
                    </Stack>
                )}
            </Box>
        </Box>
    );
}
