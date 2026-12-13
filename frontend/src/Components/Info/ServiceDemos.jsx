// Small animated previews of each service for the public Services page.
// They are illustrations with example data (see discoverContent.js), drawn
// with plain elements: no request, no real listing. Animations only run while
// the preview is on screen ("active") and stop with "reduce motion".

import { useEffect, useState } from "react";
import { keyframes } from "@emotion/react";
import { Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import PlaceRoundedIcon from "@mui/icons-material/PlaceRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import DirectionsCarRoundedIcon from "@mui/icons-material/DirectionsCarRounded";
import TwoWheelerRoundedIcon from "@mui/icons-material/TwoWheelerRounded";
import PlumbingRoundedIcon from "@mui/icons-material/PlumbingRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import ShoppingBasketRoundedIcon from "@mui/icons-material/ShoppingBasketRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import PhoneRoundedIcon from "@mui/icons-material/PhoneRounded";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import InstagramIcon from "@mui/icons-material/Instagram";
import FacebookIcon from "@mui/icons-material/Facebook";
import { DeliveryRiderSvgIcon } from "../ui/icons/DeliveryRiderIcon";

const pop = keyframes`
    0% { opacity: 0; transform: translateY(10px) scale(0.96); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
`;
const pulse = keyframes`
    0% { box-shadow: 0 0 0 0 rgba(255,255,255,0.65); }
    100% { box-shadow: 0 0 0 14px rgba(255,255,255,0); }
`;
const heart = keyframes`
    0%, 55% { transform: scale(1); color: #CBD5E1; }
    62% { transform: scale(1.35); color: #EF4444; }
    70%, 100% { transform: scale(1); color: #EF4444; }
`;
const drive = keyframes`
    0% { left: 4%; }
    100% { left: calc(96% - 26px); }
`;
const fill = keyframes`
    0% { width: 8%; }
    100% { width: 72%; }
`;
const float = keyframes`
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-6px); }
`;

const card = {
    bgcolor: "background.paper",
    borderRadius: "16px",
    boxShadow: "0 10px 30px rgba(15,23,42,0.10)",
    border: "1px solid var(--ms-EEF2F7)",
};

// Animation only while visible and when motion is allowed.
const run = (active, animation) => ({
    animation: active ? animation : "none",
    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

// Counts 0, 1, 2 ... every "ms" while active, looping after "max".
const reducedMotion = () =>
    typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

function useTicker(active, max, ms) {
    const [tick, setTick] = useState(0);
    const still = reducedMotion();

    useEffect(() => {
        if (!active || still) return undefined;
        const id = setInterval(() => setTick((value) => (value >= max ? 0 : value + 1)), ms);
        return () => clearInterval(id);
    }, [active, still, max, ms]);

    return active && !still ? tick : max;
}

/* ---------------- Property ---------------- */

function PropertyDemo({ demo, color, active }) {
    return (
        <Box sx={{ position: "relative", width: "100%", maxWidth: 380, mx: "auto" }}>
            <Box sx={{ ...card, overflow: "hidden" }}>
                <Box
                    sx={{
                        height: 150,
                        position: "relative",
                        background: `linear-gradient(160deg, var(--ms-BFDBFE) 0%, #93C5FD 45%, var(--ms-FDE68A) 100%)`,
                    }}
                >
                    {/* Simple building drawing */}
                    <Box sx={{ position: "absolute", insetInlineStart: 28, bottom: 0, width: 120, height: 104, bgcolor: "neutral.50", borderRadius: "6px 6px 0 0" }}>
                        {[0, 1, 2].map((row) =>
                            [0, 1, 2].map((col) => (
                                <Box
                                    key={`${row}-${col}`}
                                    sx={{ position: "absolute", top: 14 + row * 28, insetInlineStart: 14 + col * 34, width: 22, height: 16, borderRadius: "3px", bgcolor: row === 1 && col === 1 ? "tint.FDE68A" : "tint.BFDBFE" }}
                                />
                            ))
                        )}
                    </Box>
                    <Box sx={{ position: "absolute", insetInlineStart: 160, bottom: 0, width: 70, height: 70, bgcolor: "neutral.200", borderRadius: "6px 6px 0 0" }} />
                    <Box
                        sx={{
                            position: "absolute",
                            top: 12,
                            insetInlineEnd: 12,
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            bgcolor: "background.paper",
                            display: "grid",
                            placeItems: "center",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
                        }}
                    >
                        <FavoriteRoundedIcon sx={{ fontSize: 20, color: "#EF4444", ...run(active, `${heart} 3.2s ease-in-out infinite`) }} />
                    </Box>
                </Box>
                <Box sx={{ p: 2 }}>
                    <Typography sx={{ fontWeight: 800, fontSize: "1.05rem" }}>
                        <Box component="span" sx={{ color }}>{demo.price}</Box>{" "}
                        <Box component="span" sx={{ color: "text.secondary", fontWeight: 600, fontSize: "0.85rem" }}>{demo.per}</Box>
                    </Typography>
                    <Typography sx={{ fontWeight: 600, fontSize: "0.9rem", mt: 0.25 }}>{demo.title}</Typography>
                    <Stack direction="row" spacing={0.75} sx={{ mt: 1.25, flexWrap: "wrap" }} useFlexGap>
                        {demo.facts.map((fact) => (
                            <Box key={fact} sx={{ px: 1, py: 0.25, borderRadius: "8px", bgcolor: alpha(color, 0.08), color, fontSize: "0.75rem", fontWeight: 700 }}>
                                {fact}
                            </Box>
                        ))}
                    </Stack>
                </Box>
            </Box>

            {/* Mini map */}
            <Box
                sx={{
                    ...card,
                    position: "absolute",
                    insetInlineEnd: { xs: -6, sm: -28 },
                    bottom: { xs: -70, sm: -34 },
                    width: { xs: 132, sm: 150 },
                    height: { xs: 92, sm: 112 },
                    overflow: "hidden",
                    background: "repeating-linear-gradient(45deg,var(--ms-ECFDF5) 0 14px,var(--ms-F0FDF4) 14px 28px)",
                    ...run(active, `${float} 4s ease-in-out infinite`),
                }}
            >
                <Box sx={{ position: "absolute", top: 46, left: 0, right: 0, height: 10, bgcolor: "background.paper" }} />
                <Box sx={{ position: "absolute", left: 64, top: 0, bottom: 0, width: 9, bgcolor: "background.paper" }} />
                {[[22, 18], [96, 22], [40, 70], [110, 76]].map(([x, y], index) => (
                    <PlaceRoundedIcon
                        key={index}
                        sx={{
                            position: "absolute",
                            left: x,
                            top: y,
                            fontSize: index === 1 ? 26 : 18,
                            color: index === 1 ? color : alpha(color, 0.45),
                            opacity: active ? 0 : 1,
                            ...run(active, `${pop} .5s ease-out ${0.3 + index * 0.35}s forwards`),
                        }}
                    />
                ))}
                <Typography sx={{ position: "absolute", bottom: 6, insetInlineStart: 8, fontSize: "0.68rem", fontWeight: 700, color: "tintText.065F46" }}>
                    {demo.near}
                </Typography>
            </Box>
        </Box>
    );
}

/* ---------------- Vehicles ---------------- */

function VehiclesDemo({ demo, color, active }) {
    const shown = useTicker(active, 3, 900);
    const icons = [DirectionsCarRoundedIcon, DirectionsCarRoundedIcon, TwoWheelerRoundedIcon];

    return (
        <Box sx={{ ...card, p: 2, width: "100%", maxWidth: 380, mx: "auto" }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", mb: 1.5, flexWrap: "wrap" }} useFlexGap>
                <TuneRoundedIcon sx={{ color, fontSize: 20 }} />
                {demo.filters.map((filter) => (
                    <Box key={filter} sx={{ px: 1.25, py: 0.35, borderRadius: "999px", bgcolor: color, color: "#fff", fontSize: "0.75rem", fontWeight: 700 }}>
                        {filter}
                    </Box>
                ))}
            </Stack>
            <Stack spacing={1}>
                {demo.items.map(([name, meta, price], index) => {
                    const Icon = icons[index];
                    const visible = index < shown || !active;
                    return (
                        <Stack
                            key={name}
                            direction="row"
                            spacing={1.25}
                            sx={{
                                alignItems: "center",
                                p: 1,
                                borderRadius: "12px",
                                border: "1px solid var(--ms-EEF2F7)",
                                opacity: visible ? 1 : 0,
                                transform: visible ? "none" : "translateY(8px)",
                                transition: "all .45s ease",
                            }}
                        >
                            <Box sx={{ width: 54, height: 42, borderRadius: "10px", bgcolor: alpha(color, 0.1), display: "grid", placeItems: "center", flexShrink: 0 }}>
                                <Icon sx={{ color }} />
                            </Box>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.88rem" }}>{name}</Typography>
                                <Typography noWrap sx={{ color: "text.secondary", fontSize: "0.75rem" }}>{meta}</Typography>
                            </Box>
                            <Typography sx={{ fontWeight: 800, fontSize: "0.82rem", color, whiteSpace: "nowrap" }}>{price}</Typography>
                        </Stack>
                    );
                })}
            </Stack>
        </Box>
    );
}

/* ---------------- Daily worker ---------------- */

function WorkerDemo({ demo, color, active }) {
    const answers = useTicker(active, 3, 1100);

    return (
        <Stack spacing={1.5} sx={{ width: "100%", maxWidth: 380, mx: "auto" }}>
            <Box sx={{ ...card, p: 2 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <Box sx={{ width: 56, height: 56, borderRadius: "50%", background: `linear-gradient(135deg, ${color}, ${alpha(color, 0.55)})`, display: "grid", placeItems: "center", color: "#fff", flexShrink: 0 }}>
                        <PlumbingRoundedIcon />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                            <Typography sx={{ fontWeight: 800 }}>{demo.name}</Typography>
                            <VerifiedRoundedIcon sx={{ fontSize: 17, color: "#2563EB" }} />
                        </Stack>
                        <Typography sx={{ color: "text.secondary", fontSize: "0.8rem" }}>{demo.trade}</Typography>
                        <Stack direction="row" sx={{ alignItems: "center", mt: 0.25 }}>
                            {[0, 1, 2, 3, 4].map((star) => (
                                <StarRoundedIcon key={star} sx={{ fontSize: 16, color: "#F59E0B" }} />
                            ))}
                            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, mx: 0.5 }}>4.9</Typography>
                        </Stack>
                    </Box>
                </Stack>
                <Box sx={{ mt: 1.5, display: "inline-flex", alignItems: "center", gap: 0.75, px: 1.25, py: 0.4, borderRadius: "999px", bgcolor: "tint.DCFCE7", color: "tintText.15803D", fontSize: "0.75rem", fontWeight: 700 }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#22C55E" }} />
                    {demo.available}
                </Box>
            </Box>

            <Box sx={{ ...card, p: 2, display: "flex", alignItems: "center", gap: 1.5 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.9rem" }}>{demo.job}</Typography>
                    <Stack direction="row" sx={{ mt: 0.75 }}>
                        {[0, 1, 2].map((index) => (
                            <Box
                                key={index}
                                sx={{
                                    width: 26,
                                    height: 26,
                                    borderRadius: "50%",
                                    border: "2px solid var(--ms-FFFFFF)",
                                    marginInlineStart: index ? "-8px" : 0,
                                    bgcolor: [color, "#F59E0B", "#6366F1"][index],
                                    opacity: index < answers ? 1 : 0.15,
                                    transition: "opacity .4s ease",
                                }}
                            />
                        ))}
                    </Stack>
                </Box>
                <Box sx={{ textAlign: "center", flexShrink: 0 }}>
                    <Typography sx={{ fontWeight: 900, fontSize: "1.6rem", color, lineHeight: 1 }}>{answers}</Typography>
                    <Typography sx={{ fontSize: "0.7rem", color: "text.secondary", fontWeight: 600 }}>{demo.answers}</Typography>
                </Box>
            </Box>
        </Stack>
    );
}

/* ---------------- Taxi ---------------- */

function TaxiDemo({ demo, color, active }) {
    const shown = useTicker(active, 4, 950);
    const offers = [
        ["Hassan", "35 MAD", 4],
        ["Omar", "30 MAD", 7],
        ["Rachid", "40 MAD", 2],
    ];
    const chosen = shown >= 4 ? 1 : -1;

    return (
        <Box sx={{ ...card, p: 2, width: "100%", maxWidth: 380, mx: "auto" }}>
            <Stack spacing={0.75} sx={{ p: 1.25, borderRadius: "12px", bgcolor: "neutral.50" }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Box sx={{ width: 10, height: 10, borderRadius: "50%", border: `3px solid ${color}` }} />
                    <Typography sx={{ fontWeight: 700, fontSize: "0.88rem" }}>{demo.from}</Typography>
                </Stack>
                <Box sx={{ width: 2, height: 12, bgcolor: "neutral.300", marginInlineStart: "4px" }} />
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <PlaceRoundedIcon sx={{ fontSize: 14, color, marginInlineStart: "-2px" }} />
                    <Typography sx={{ fontWeight: 700, fontSize: "0.88rem" }}>{demo.to}</Typography>
                </Stack>
            </Stack>

            <Typography sx={{ mt: 1.5, mb: 1, fontSize: "0.75rem", fontWeight: 800, color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}>
                {demo.offers}
            </Typography>
            <Stack spacing={0.75} sx={{ minHeight: 162 }}>
                {offers.map(([name, price, eta], index) => {
                    const visible = index < shown || !active;
                    const isChosen = index === chosen;
                    return (
                        <Stack
                            key={name}
                            direction="row"
                            spacing={1}
                            sx={{
                                alignItems: "center",
                                p: 1,
                                borderRadius: "12px",
                                border: "1.5px solid",
                                borderColor: isChosen ? color : "#EEF2F7",
                                bgcolor: isChosen ? alpha(color, 0.08) : "#fff",
                                opacity: visible ? 1 : 0,
                                transform: visible ? "none" : "translateX(14px)",
                                transition: "all .45s ease",
                            }}
                        >
                            <Box sx={{ width: 32, height: 32, borderRadius: "50%", bgcolor: "tint.FEF9C3", display: "grid", placeItems: "center", flexShrink: 0 }}>
                                <LocalTaxiRoundedIcon sx={{ fontSize: 18, color }} />
                            </Box>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.85rem" }}>{name}</Typography>
                                <Typography sx={{ fontSize: "0.72rem", color: "text.secondary" }}>{eta} {demo.min}</Typography>
                            </Box>
                            <Typography sx={{ fontWeight: 800, fontSize: "0.88rem" }}>{price}</Typography>
                            <Box
                                sx={{
                                    px: 1,
                                    py: 0.4,
                                    borderRadius: "8px",
                                    fontSize: "0.72rem",
                                    fontWeight: 800,
                                    bgcolor: isChosen ? color : "#F1F5F9",
                                    color: isChosen ? "#fff" : "text.secondary",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 0.25,
                                }}
                            >
                                {isChosen && <CheckRoundedIcon sx={{ fontSize: 14 }} />}
                                {demo.accept}
                            </Box>
                        </Stack>
                    );
                })}
            </Stack>
        </Box>
    );
}

/* ---------------- Transporter ---------------- */

function TransporterDemo({ demo, color, active }) {
    return (
        <Stack spacing={1.5} sx={{ width: "100%", maxWidth: 380, mx: "auto" }}>
            <Box sx={{ ...card, p: 2 }}>
                <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                    <Box sx={{ width: 44, height: 44, borderRadius: "12px", bgcolor: alpha(color, 0.1), display: "grid", placeItems: "center" }}>
                        <LocalShippingRoundedIcon sx={{ color }} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: "0.92rem" }}>{demo.route}</Typography>
                        <Typography sx={{ color: "text.secondary", fontSize: "0.78rem" }}>{demo.vehicle}</Typography>
                    </Box>
                </Stack>

                {/* Road with the truck moving */}
                <Box sx={{ position: "relative", height: 34, mt: 2, direction: "ltr" }}>
                    <Box sx={{ position: "absolute", top: 16, left: 0, right: 0, height: 3, borderRadius: 2, background: `repeating-linear-gradient(90deg, ${alpha(color, 0.5)} 0 10px, transparent 10px 18px)` }} />
                    <Box sx={{ position: "absolute", top: 11, left: 0, width: 12, height: 12, borderRadius: "50%", bgcolor: color }} />
                    <Box sx={{ position: "absolute", top: 11, right: 0, width: 12, height: 12, borderRadius: "50%", border: `3px solid ${color}`, bgcolor: "background.paper" }} />
                    <LocalShippingRoundedIcon
                        sx={{
                            position: "absolute",
                            top: 0,
                            left: "4%",
                            fontSize: 26,
                            color,
                            ...run(active, `${drive} 3.6s ease-in-out infinite alternate`),
                        }}
                    />
                </Box>

                <Typography sx={{ mt: 1, fontSize: "0.75rem", fontWeight: 700, color: "text.secondary" }}>{demo.load}</Typography>
                <Box sx={{ mt: 0.5, height: 10, borderRadius: 5, bgcolor: "neutral.100", overflow: "hidden" }}>
                    <Box sx={{ height: "100%", width: "72%", borderRadius: 5, background: `linear-gradient(90deg, ${alpha(color, 0.6)}, ${color})`, ...run(active, `${fill} 2.4s ease-out`) }} />
                </Box>
            </Box>

            <Stack direction="row" spacing={1.25} sx={{ ...card, p: 1.5, alignItems: "center", justifyContent: "space-between" }}>
                <Typography sx={{ fontWeight: 700, fontSize: "0.88rem" }}>{demo.ret}</Typography>
                <Box sx={{ px: 1.25, py: 0.4, borderRadius: "999px", bgcolor: "tint.DCFCE7", color: "tintText.15803D", fontWeight: 900, fontSize: "0.85rem", ...run(active, `${float} 2.6s ease-in-out infinite`) }}>
                    {demo.save}
                </Box>
            </Stack>
        </Stack>
    );
}

/* ---------------- Delivery man ---------------- */

function DeliveryDemo({ demo, color, active }) {
    const step = useTicker(active, 4, 1000);
    const done = Math.min(step, 4);

    return (
        <Box sx={{ ...card, p: 2, width: "100%", maxWidth: 380, mx: "auto" }}>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", mb: 2 }}>
                <Box sx={{ width: 44, height: 44, borderRadius: "12px", bgcolor: alpha(color, 0.1), display: "grid", placeItems: "center" }}>
                    <ShoppingBasketRoundedIcon sx={{ color }} />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: "0.88rem", minWidth: 0 }}>{demo.item}</Typography>
            </Stack>

            <Stack spacing={0}>
                {demo.steps.map((label, index) => {
                    const reached = index < done;
                    const current = index === done - 1;
                    return (
                        <Stack key={label} direction="row" spacing={1.25} sx={{ alignItems: "stretch" }}>
                            <Stack sx={{ alignItems: "center", width: 26 }}>
                                <Box
                                    sx={{
                                        width: 24,
                                        height: 24,
                                        borderRadius: "50%",
                                        display: "grid",
                                        placeItems: "center",
                                        bgcolor: reached ? color : "#F1F5F9",
                                        color: "#fff",
                                        transition: "background-color .35s ease",
                                        ...(current && active ? run(active, `${pulse} 1s ease-out infinite`) : {}),
                                    }}
                                >
                                    {reached && (index === 2 && current ? <DeliveryRiderSvgIcon sx={{ fontSize: 15 }} /> : <CheckRoundedIcon sx={{ fontSize: 15 }} />)}
                                </Box>
                                {index < demo.steps.length - 1 && (
                                    <Box sx={{ width: 2, flex: 1, minHeight: 16, bgcolor: index < done - 1 ? color : "#E2E8F0", transition: "background-color .35s ease" }} />
                                )}
                            </Stack>
                            <Typography sx={{ fontSize: "0.86rem", fontWeight: reached ? 700 : 500, color: reached ? "text.primary" : "text.disabled", pb: 1.25, pt: "2px" }}>
                                {label}
                            </Typography>
                        </Stack>
                    );
                })}
            </Stack>

            <Stack direction="row" sx={{ mt: 0.5, p: 1.25, borderRadius: "12px", bgcolor: alpha(color, 0.07), alignItems: "center", justifyContent: "space-between", gap: 1 }}>
                <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color }}>{demo.code}</Typography>
                <Stack direction="row" spacing={0.5} sx={{ direction: "ltr" }}>
                    {["4", "8", "2", "1"].map((digit, index) => (
                        <Box key={index} sx={{ width: 26, height: 32, borderRadius: "8px", bgcolor: "background.paper", border: `1.5px solid ${alpha(color, 0.35)}`, display: "grid", placeItems: "center", fontWeight: 900, color }}>
                            {digit}
                        </Box>
                    ))}
                </Stack>
            </Stack>
        </Box>
    );
}

/* ---------------- Services & Companies ---------------- */

function CompanyDemo({ demo, color, active }) {
    // Search "office cleaning": the companies appear one by one, then the first one shows its contacts.
    const shown = useTicker(active, 4, 1000);
    const results = [
        ["Clean Pro", demo.category, "1.2 km", true],
        ["Sparkle Services", demo.category, "2.8 km", false],
        ["Nettoyage Souss", demo.category, "4.1 km", false],
    ];
    const open = shown >= 4 || !active;

    return (
        <Stack spacing={1.5} sx={{ width: "100%", maxWidth: 380, mx: "auto" }}>
            <Box sx={{ ...card, p: 1.25, display: "flex", alignItems: "center", gap: 1 }}>
                <SearchRoundedIcon sx={{ color }} />
                <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", flex: 1 }} noWrap>{demo.query}</Typography>
                <Box sx={{ px: 1, py: 0.35, borderRadius: "8px", bgcolor: alpha(color, 0.1), color, fontSize: "0.72rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 0.25 }}>
                    <PlaceRoundedIcon sx={{ fontSize: 14 }} />
                    {demo.city}
                </Box>
            </Box>
            <Box sx={{ ...card, p: 1.5 }}>
                <Typography sx={{ mb: 0.75, fontSize: "0.72rem", fontWeight: 800, color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}>{demo.results}</Typography>
                <Stack spacing={0.75} sx={{ minHeight: 214 }}>
                    {results.map(([name, category, km, verified], index) => {
                        const visible = index < shown || !active;
                        const chosen = index === 0 && open;
                        return (
                            <Box
                                key={name}
                                sx={{
                                    p: 1,
                                    borderRadius: "12px",
                                    border: "1.5px solid",
                                    borderColor: chosen ? color : "#EEF2F7",
                                    bgcolor: chosen ? alpha(color, 0.06) : "#fff",
                                    opacity: visible ? 1 : 0,
                                    transform: visible ? "none" : "translateY(8px)",
                                    transition: "all .45s ease",
                                }}
                            >
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                    <Box sx={{ width: 30, height: 30, borderRadius: "9px", bgcolor: alpha(color, 0.12), color, display: "grid", placeItems: "center", fontWeight: 900, fontSize: "0.8rem", flexShrink: 0 }}>{name.charAt(0)}</Box>
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Stack direction="row" spacing={0.4} sx={{ alignItems: "center" }}>
                                            <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.84rem" }}>{name}</Typography>
                                            {verified && <VerifiedRoundedIcon sx={{ fontSize: 15, color: "#2563EB" }} />}
                                        </Stack>
                                        <Typography sx={{ fontSize: "0.7rem", color: "text.secondary" }} noWrap>{category}</Typography>
                                    </Box>
                                    <Typography sx={{ fontWeight: 800, fontSize: "0.78rem", whiteSpace: "nowrap", color: "text.secondary" }} dir="ltr">{km}</Typography>
                                </Stack>
                                {chosen && (
                                    <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: "center" }}>
                                        <Box sx={{ px: 1, py: 0.5, borderRadius: "8px", bgcolor: color, color: "#fff", fontSize: "0.72rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 0.4 }}>
                                            <PhoneRoundedIcon sx={{ fontSize: 14 }} />
                                            {demo.call}
                                        </Box>
                                        <Box sx={{ px: 1, py: 0.5, borderRadius: "8px", bgcolor: "#16A34A", color: "#fff", fontSize: "0.72rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 0.4 }}>
                                            <WhatsAppIcon sx={{ fontSize: 14 }} />
                                            WhatsApp
                                        </Box>
                                        <Box sx={{ flex: 1 }} />
                                        <InstagramIcon sx={{ fontSize: 18, color: "#E1306C" }} />
                                        <FacebookIcon sx={{ fontSize: 18, color: "#1877F2" }} />
                                    </Stack>
                                )}
                            </Box>
                        );
                    })}
                </Stack>
            </Box>
        </Stack>
    );
}

function RestaurantDemo({ demo, color, active }) {
    // Search "Tacos": the dishes appear cheapest first, then the first one shows its rating and "Call".
    const shown = useTicker(active, 4, 1000);
    const dishes = [
        ["Tacos poulet", "Snack Atlas", "30 MAD", "4.8"],
        ["Tacos mixte", "Chez Brahim", "35 MAD", "4.6"],
        ["Tacos XL", "Fast Talborjt", "45 MAD", "4.4"],
    ];
    const open = shown >= 4 || !active;

    return (
        <Stack spacing={1.5} sx={{ width: "100%", maxWidth: 380, mx: "auto" }}>
            <Box sx={{ ...card, p: 1.25, display: "flex", alignItems: "center", gap: 1 }}>
                <SearchRoundedIcon sx={{ color }} />
                <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", flex: 1 }} noWrap>{demo.query}</Typography>
                <Box sx={{ px: 1, py: 0.35, borderRadius: "8px", bgcolor: alpha(color, 0.1), color, fontSize: "0.72rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 0.25 }}>
                    <PlaceRoundedIcon sx={{ fontSize: 14 }} />
                    {demo.city}
                </Box>
            </Box>
            <Box sx={{ ...card, p: 1.5 }}>
                <Typography sx={{ mb: 0.75, fontSize: "0.72rem", fontWeight: 800, color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}>{demo.results}</Typography>
                <Stack spacing={0.75} sx={{ minHeight: 214 }}>
                    {dishes.map(([name, place, price, stars], index) => {
                        const visible = index < shown || !active;
                        const chosen = index === 0 && open;
                        return (
                            <Box
                                key={name}
                                sx={{
                                    p: 1,
                                    borderRadius: "12px",
                                    border: "1.5px solid",
                                    borderColor: chosen ? color : "#EEF2F7",
                                    bgcolor: chosen ? alpha(color, 0.06) : "#fff",
                                    opacity: visible ? 1 : 0,
                                    transform: visible ? "none" : "translateY(8px)",
                                    transition: "all .45s ease",
                                }}
                            >
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                                    <Box sx={{ width: 34, height: 34, borderRadius: "9px", bgcolor: alpha(color, 0.12), display: "grid", placeItems: "center", fontSize: "1.1rem", flexShrink: 0 }}>🌮</Box>
                                    <Box sx={{ flex: 1, minWidth: 0 }}>
                                        <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.84rem" }}>{name}</Typography>
                                        <Typography sx={{ fontSize: "0.7rem", color: "text.secondary" }} noWrap>
                                            {place} · <Box component="span" sx={{ color: "tintText.15803D", fontWeight: 700 }}>{demo.open}</Box>
                                        </Typography>
                                    </Box>
                                    <Typography sx={{ fontWeight: 900, fontSize: "0.86rem", whiteSpace: "nowrap", color }} dir="ltr">{price}</Typography>
                                </Stack>
                                {chosen && (
                                    <Stack direction="row" spacing={0.75} sx={{ mt: 1, alignItems: "center" }}>
                                        <StarRoundedIcon sx={{ fontSize: 17, color: "#F59E0B" }} />
                                        <Typography sx={{ fontSize: "0.78rem", fontWeight: 800 }}>{stars}</Typography>
                                        <Box sx={{ flex: 1 }} />
                                        <Box sx={{ px: 1, py: 0.5, borderRadius: "8px", bgcolor: color, color: "#fff", fontSize: "0.72rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 0.4 }}>
                                            <PhoneRoundedIcon sx={{ fontSize: 14 }} />
                                            {demo.call}
                                        </Box>
                                        <Box sx={{ px: 1, py: 0.5, borderRadius: "8px", bgcolor: "#16A34A", color: "#fff", fontSize: "0.72rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 0.4 }}>
                                            <WhatsAppIcon sx={{ fontSize: 14 }} />
                                            WhatsApp
                                        </Box>
                                    </Stack>
                                )}
                            </Box>
                        );
                    })}
                </Stack>
            </Box>
        </Stack>
    );
}

const DEMOS = {
    property: PropertyDemo,
    vehicles: VehiclesDemo,
    dailyWorker: WorkerDemo,
    driver: TaxiDemo,
    transporter: TransporterDemo,
    deliveryMan: DeliveryDemo,
    company: CompanyDemo,
    restaurant: RestaurantDemo,
};

export default function ServiceDemo({ id, demo, color, active, example }) {
    const Demo = DEMOS[id];
    if (!Demo) return null;

    return (
        <Box
            sx={{
                position: "relative",
                borderRadius: "28px",
                p: { xs: 2.5, sm: 4 },
                pb: id === "property" ? { xs: 11, sm: 7 } : { xs: 2.5, sm: 4 },
                background: `radial-gradient(120% 120% at 0% 0%, ${alpha(color, 0.18)} 0%, ${alpha(color, 0.05)} 55%, var(--ms-FFFFFF) 100%)`,
                border: "1px solid",
                borderColor: alpha(color, 0.15),
                minHeight: { md: 340 },
                display: "flex",
                alignItems: "center",
            }}
        >
            <Box
                aria-hidden="true"
                sx={{
                    position: "absolute",
                    top: 12,
                    insetInlineEnd: 14,
                    px: 1,
                    py: 0.25,
                    borderRadius: "999px",
                    bgcolor: "rgba(255,255,255,0.85)",
                    border: "1px solid var(--ms-E2E8F0)",
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    color: "text.secondary",
                    zIndex: 1,
                }}
            >
                {example}
            </Box>
            <Box aria-hidden="true" sx={{ width: "100%" }}>
                <Demo demo={demo} color={color} active={active} />
            </Box>
        </Box>
    );
}
