// "Remove profiles that are not workers" section of the worker External
// profiles admin page.
//
// General websites (Maghrebna, Flink...) also publish hotels, cars, shops,
// and worker platforms publish client requests ("je cherche un plombier"). The collector now skips them, and this
// section removes the ones saved before. "Find" only counts them; "Remove"
// deletes them and remembers them so they are never collected again.

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, Chip, CircularProgress, Link, Stack, Typography } from "@mui/material";
import CleaningServicesOutlinedIcon from "@mui/icons-material/CleaningServicesOutlined";
import ManageSearchRoundedIcon from "@mui/icons-material/ManageSearchRounded";

import axiosInstance from "../../../api/axiosInstance";
import { API } from "./externalOptions";
import { SectionCard } from "./sourcesUi";

const REASON_KEYS = {
    "off-topic": ["workerExternal.cleanup.reasons.offTopic", "Not a worker (real estate, car, hotel, product)"],
    request: ["workerExternal.cleanup.reasons.request", "A client's request"],
    "no-title": ["workerExternal.cleanup.reasons.noTitle", "No real title"],
    "not-worker": ["workerExternal.cleanup.reasons.notWorker", "No trade found"],
};

export default function WorkerNonWorkerCleanup({ disabled = false, onFinished }) {
    const { t } = useTranslation();
    const [loading, setLoading] = useState("");
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");

    const run = async (dryRun) => {
        setLoading(dryRun ? "find" : "remove");
        setError("");
        try {
            const response = await axiosInstance.post(`${API}/cleanup`, { dryRun });
            setResult(response.data);
            if (!dryRun) onFinished?.();
        } catch (requestError) {
            setError(requestError.response?.data?.message || t("workerExternal.cleanup.failed", "The cleanup failed."));
        } finally {
            setLoading("");
        }
    };

    const found = result?.found || 0;

    return (
        <SectionCard
            id="non-worker-cleanup"
            title={t("workerExternal.cleanup.title", "Remove profiles that are not workers")}
            subtitle={t(
                "workerExternal.cleanup.subtitle",
                "General websites also publish hotels, cars and shops, and worker websites publish client requests. New collections skip them; this removes the ones saved before and stops them from coming back."
            )}
        >
            <Stack spacing={1.5}>
                {error && (
                    <Alert severity="error" onClose={() => setError("")}>
                        {error}
                    </Alert>
                )}

                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
                    <Button
                        variant="outlined"
                        startIcon={loading === "find" ? <CircularProgress size={16} /> : <ManageSearchRoundedIcon />}
                        disabled={Boolean(loading) || disabled}
                        onClick={() => run(true)}
                    >
                        {t("workerExternal.cleanup.find", "Find them")}
                    </Button>
                    <Button
                        variant="contained"
                        color="error"
                        startIcon={loading === "remove" ? <CircularProgress size={16} color="inherit" /> : <CleaningServicesOutlinedIcon />}
                        disabled={Boolean(loading) || disabled || !result?.dryRun || !found}
                        onClick={() => run(false)}
                    >
                        {t("workerExternal.cleanup.remove", "Remove {{count}} profiles", { count: found })}
                    </Button>
                </Stack>

                {result && (
                    <Alert severity={result.dryRun ? (found ? "warning" : "success") : "success"}>
                        {result.dryRun
                            ? found
                                ? t("workerExternal.cleanup.foundSome", "{{found}} of {{checked}} profiles are not workers.", { found, checked: result.checked })
                                : t("workerExternal.cleanup.foundNone", "All {{checked}} profiles are workers.", { checked: result.checked })
                            : t("workerExternal.cleanup.removed", "{{count}} profiles removed.", { count: result.removed })}
                    </Alert>
                )}

                {result?.dryRun && found > 0 && (
                    <Box>
                        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 0.75, mb: 1 }}>
                            {Object.entries(result.bySite || {}).map(([site, count]) => (
                                <Chip key={site} size="small" variant="outlined" label={`${site} · ${count}`} />
                            ))}
                        </Stack>
                        <Stack spacing={0.5}>
                            {(result.examples || []).map((item) => {
                                const [key, fallback] = REASON_KEYS[item.reason] || REASON_KEYS["not-worker"];
                                return (
                                    <Typography key={item.sourceUrl} variant="body2" noWrap sx={{ color: "text.secondary" }}>
                                        <Chip size="small" label={t(key, fallback)} sx={{ mr: 1, height: 20, fontSize: 11 }} />
                                        <Link href={item.sourceUrl} target="_blank" rel="noopener noreferrer" underline="hover">
                                            {item.title || item.sourceUrl}
                                        </Link>
                                    </Typography>
                                );
                            })}
                        </Stack>
                    </Box>
                )}
            </Stack>
        </SectionCard>
    );
}
