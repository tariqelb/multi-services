// src/Apps/DailyWorker/Jobs/VoiceRecorder.jsx
//
// Record a voice note in the browser (up to 2 minutes), listen to it, record
// again or remove it. A recorded or chosen audio file is given to onChange(File | null).

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Box, Button, IconButton, LinearProgress, Stack, Tooltip, Typography } from "@mui/material";
import MicRoundedIcon from "@mui/icons-material/MicRounded";
import StopRoundedIcon from "@mui/icons-material/StopRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";

import { durationText } from "./jobFormat";

const MAX_SECONDS = 120;
const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPT = "audio/webm,audio/ogg,audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,.webm,.ogg,.opus,.mp3,.m4a,.wav";

const pickMime = () => {
    if (typeof MediaRecorder === "undefined") return "";
    return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported?.(type)) || "";
};

export default function VoiceRecorder({ value, onChange }) {
    const { t } = useTranslation();
    const [recording, setRecording] = useState(false);
    const [seconds, setSeconds] = useState(0);
    const [error, setError] = useState("");
    const recorderRef = useRef(null);
    const streamRef = useRef(null);
    const timerRef = useRef(null);
    const inputRef = useRef(null);

    // Preview URL of the current file (released when it changes).
    const url = useMemo(() => (value ? URL.createObjectURL(value) : ""), [value]);
    useEffect(() => () => url && URL.revokeObjectURL(url), [url]);

    const stopTracks = () => {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        clearInterval(timerRef.current);
    };
    useEffect(() => stopTracks, []);

    const start = async () => {
        setError("");
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
            setError(t("workersApp.jobs.voice.unsupported", "Your browser cannot record. Upload an audio file instead."));
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;
            const mimeType = pickMime();
            const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
            const chunks = [];
            recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
            recorder.onstop = () => {
                stopTracks();
                setRecording(false);
                const type = (recorder.mimeType || mimeType || "audio/webm").split(";")[0];
                const extension = type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : "webm";
                const blob = new Blob(chunks, { type });
                if (blob.size) onChange(new File([blob], `voice-note.${extension}`, { type }));
            };
            recorderRef.current = recorder;
            recorder.start();
            setSeconds(0);
            setRecording(true);
            const started = Date.now();
            timerRef.current = setInterval(() => {
                const elapsed = Math.floor((Date.now() - started) / 1000);
                setSeconds(elapsed);
                if (elapsed >= MAX_SECONDS && recorder.state === "recording") recorder.stop();
            }, 250);
        } catch {
            stopTracks();
            setError(t("workersApp.jobs.voice.denied", "Allow the microphone to record, or upload an audio file."));
        }
    };

    const stop = () => recorderRef.current?.state === "recording" && recorderRef.current.stop();

    const chooseFile = (fileList) => {
        const file = fileList?.[0];
        if (!file) return;
        if (file.size > MAX_BYTES) {
            setError(t("workersApp.jobs.voice.tooBig", "The audio file can be up to 8 MB."));
            return;
        }
        setError("");
        onChange(file);
    };

    return (
        <Box sx={{ p: 2, borderRadius: 3, border: "1px dashed", borderColor: recording ? "error.main" : "divider", bgcolor: recording ? "tint.FEF2F2" : "#FBFCFE" }}>
            {recording ? (
                <Stack spacing={1.25}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Box sx={{ width: 12, height: 12, borderRadius: "50%", bgcolor: "error.main", animation: "pulse 1s infinite", "@keyframes pulse": { "50%": { opacity: 0.3 } } }} />
                        <Typography sx={{ fontWeight: 700 }}>
                            {t("workersApp.jobs.voice.recording", "Recording…")} {durationText(seconds)} / {durationText(MAX_SECONDS)}
                        </Typography>
                        <Box sx={{ flex: 1 }} />
                        <Button variant="contained" color="error" startIcon={<StopRoundedIcon />} onClick={stop}>
                            {t("workersApp.jobs.voice.stop", "Stop")}
                        </Button>
                    </Stack>
                    <LinearProgress variant="determinate" value={Math.min(100, (seconds / MAX_SECONDS) * 100)} color="error" />
                </Stack>
            ) : value ? (
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Box component="audio" controls src={url} sx={{ flex: 1, minWidth: 0, height: 40 }} />
                    <Tooltip title={t("workersApp.jobs.voice.remove", "Remove the voice note")}>
                        <IconButton color="error" onClick={() => onChange(null)} aria-label={t("workersApp.jobs.voice.remove", "Remove the voice note")}>
                            <DeleteOutlineRoundedIcon />
                        </IconButton>
                    </Tooltip>
                </Stack>
            ) : (
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} sx={{ alignItems: { sm: "center" } }}>
                    <Button variant="contained" startIcon={<MicRoundedIcon />} onClick={start}>
                        {t("workersApp.jobs.voice.record", "Record a voice note")}
                    </Button>
                    <Button variant="text" startIcon={<UploadFileRoundedIcon />} onClick={() => inputRef.current?.click()}>
                        {t("workersApp.jobs.voice.upload", "or upload an audio file")}
                    </Button>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        {t("workersApp.jobs.voice.hint", "Up to 2 minutes. Explain the job in your own words.")}
                    </Typography>
                </Stack>
            )}
            <input
                ref={inputRef}
                type="file"
                hidden
                accept={ACCEPT}
                onChange={(event) => {
                    chooseFile(event.target.files);
                    event.target.value = "";
                }}
            />
            {error && (
                <Alert severity="info" sx={{ mt: 1.5 }} onClose={() => setError("")}>
                    {error}
                </Alert>
            )}
        </Box>
    );
}
