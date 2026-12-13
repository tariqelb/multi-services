// Public "Services" page (/services): presents every service to visitors who
// do not have an account yet, with an animated example of each one.
// Text: discoverContent.js (en / fr / ar). Examples: ServiceDemos.jsx.

import { useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { keyframes } from "@emotion/react";

import { Accordion, AccordionDetails, AccordionSummary, Box, Button, Container, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

import HomeWorkRoundedIcon from "@mui/icons-material/HomeWorkRounded";
import DirectionsCarRoundedIcon from "@mui/icons-material/DirectionsCarRounded";
import EngineeringRoundedIcon from "@mui/icons-material/EngineeringRounded";
import LocalTaxiRoundedIcon from "@mui/icons-material/LocalTaxiRounded";
import LocalShippingRoundedIcon from "@mui/icons-material/LocalShippingRounded";
import BusinessCenterRoundedIcon from "@mui/icons-material/BusinessCenterRounded";
import RestaurantRoundedIcon from "@mui/icons-material/RestaurantRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import MoneyOffRoundedIcon from "@mui/icons-material/MoneyOffRounded";
import MapRoundedIcon from "@mui/icons-material/MapRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import TranslateRoundedIcon from "@mui/icons-material/TranslateRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CampaignRoundedIcon from "@mui/icons-material/CampaignRounded";

import { DeliveryRiderSvgIcon } from "../ui/icons/DeliveryRiderIcon";
import ServiceDemo from "./ServiceDemos";
import { getDiscoverContent } from "./discoverContent";

const SIGNUP = "/login?form=signup";
const NAVY = "#0B2E5C";

const SERVICES = [
    { id: "property", color: "#2563EB", Icon: HomeWorkRoundedIcon },
    { id: "vehicles", color: "#EA580C", Icon: DirectionsCarRoundedIcon },
    { id: "dailyWorker", color: "#0D9488", Icon: EngineeringRoundedIcon },
    { id: "driver", color: "#CA8A04", Icon: LocalTaxiRoundedIcon },
    { id: "transporter", color: "#0891B2", Icon: LocalShippingRoundedIcon },
    { id: "deliveryMan", color: "#DB2777", Icon: DeliveryRiderSvgIcon },
    { id: "company", color: "#7C3AED", Icon: BusinessCenterRoundedIcon },
    { id: "restaurant", color: "#DC2626", Icon: RestaurantRoundedIcon },
];
const WHY_ICONS = [VerifiedUserRoundedIcon, MoneyOffRoundedIcon, MapRoundedIcon, NotificationsActiveRoundedIcon, StarRoundedIcon, TranslateRoundedIcon];
const STEP_ICONS = [VerifiedUserRoundedIcon, SearchRoundedIcon, CampaignRoundedIcon];

const wordIn = keyframes`
    0% { opacity: 0; transform: translateY(0.45em); }
    100% { opacity: 1; transform: translateY(0); }
`;
const drift = keyframes`
    0%, 100% { transform: translate(0, 0) scale(1); }
    50% { transform: translate(18px, -14px) scale(1.06); }
`;
const bob = keyframes`
    0%, 100% { transform: translateY(0) rotate(var(--r)); }
    50% { transform: translateY(-10px) rotate(var(--r)); }
`;

const noMotion = { "@media (prefers-reduced-motion: reduce)": { animation: "none" } };

/** True once the element has been on screen (and while it is). */
function useOnScreen(threshold = 0.25) {
    const ref = useRef(null);
    const [seen, setSeen] = useState(false);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const node = ref.current;
        if (!node || typeof IntersectionObserver === "undefined") {
            setSeen(true);
            setVisible(true);
            return undefined;
        }
        const observer = new IntersectionObserver(
            ([entry]) => {
                setVisible(entry.isIntersecting);
                if (entry.isIntersecting) setSeen(true);
            },
            { threshold }
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [threshold]);

    return [ref, seen, visible];
}

function Reveal({ children, delay = 0, sx }) {
    const [ref, seen] = useOnScreen(0.15);
    return (
        <Box
            ref={ref}
            sx={{
                opacity: seen ? 1 : 0,
                transform: seen ? "none" : "translateY(22px)",
                transition: `opacity .7s ease ${delay}s, transform .7s ease ${delay}s`,
                "@media (prefers-reduced-motion: reduce)": { opacity: 1, transform: "none", transition: "none" },
                ...sx,
            }}
        >
            {children}
        </Box>
    );
}

function SectionTitle({ children, light }) {
    return (
        <Typography
            component="h2"
            sx={{ fontWeight: 900, fontSize: { xs: "1.7rem", md: "2.3rem" }, letterSpacing: "-0.02em", textAlign: "center", color: light ? "#fff" : "text.primary", mb: { xs: 3, md: 5 } }}
        >
            {children}
        </Typography>
    );
}

/* ---------------- Hero ---------------- */

function RotatingWord({ words }) {
    const [index, setIndex] = useState(0);

    useEffect(() => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
        const id = setInterval(() => setIndex((value) => (value + 1) % words.length), 2200);
        return () => clearInterval(id);
    }, [words.length]);

    const color = SERVICES[index % SERVICES.length].color;

    return (
        <Box
            key={index}
            component="span"
            sx={{
                display: "inline-block",
                color: "#fff",
                px: "0.3em",
                mx: "0.1em",
                borderRadius: "0.25em",
                background: `linear-gradient(135deg, ${color}, ${alpha(color, 0.7)})`,
                boxShadow: `0 8px 30px ${alpha(color, 0.45)}`,
                animation: `${wordIn} .5s ease-out`,
                ...noMotion,
            }}
        >
            {words[index]}
        </Box>
    );
}

function Hero({ text, onExplore }) {
    const hero = text.page.hero;

    return (
        <Box
            sx={{
                position: "relative",
                overflow: "hidden",
                color: "#fff",
                background: `linear-gradient(160deg, ${NAVY} 0%, #0F172A 70%)`,
                pt: { xs: 6, md: 10 },
                pb: { xs: 7, md: 11 },
            }}
        >
            {/* Soft coloured lights */}
            {[
                ["#2563EB", "-8%", "-20%", 420],
                ["#DB2777", "70%", "-10%", 360],
                ["#0D9488", "40%", "55%", 380],
            ].map(([color, left, top, size], index) => (
                <Box
                    key={color}
                    aria-hidden="true"
                    sx={{
                        position: "absolute",
                        left,
                        top,
                        width: size,
                        height: size,
                        borderRadius: "50%",
                        background: color,
                        opacity: 0.28,
                        filter: "blur(90px)",
                        animation: `${drift} ${9 + index * 2}s ease-in-out infinite`,
                        ...noMotion,
                    }}
                />
            ))}

            <Container maxWidth="lg" sx={{ position: "relative" }}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1.15fr 0.85fr" }, gap: { xs: 5, md: 6 }, alignItems: "center" }}>
                    <Box>
                        <Box sx={{ display: "inline-block", px: 1.5, py: 0.5, borderRadius: "999px", border: "1px solid rgba(255,255,255,0.25)", bgcolor: "rgba(255,255,255,0.08)", fontSize: "0.8rem", fontWeight: 600, mb: 2.5 }}>
                            {hero.badge}
                        </Box>
                        <Typography
                            component="h1"
                            sx={{ fontWeight: 900, fontSize: { xs: "2.1rem", sm: "2.7rem", md: "3.4rem" }, lineHeight: 1.18, letterSpacing: "-0.03em" }}
                        >
                            {hero.before}{" "}
                            <RotatingWord words={hero.words} />{" "}
                            <Box component="span" sx={{ display: { md: "block" } }}>{hero.after}</Box>
                        </Typography>
                        <Typography sx={{ mt: 2.5, fontSize: { xs: "1rem", md: "1.12rem" }, lineHeight: 1.75, color: "rgba(255,255,255,0.78)", maxWidth: 560 }}>
                            {hero.text}
                        </Typography>

                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 4 }}>
                            <Button
                                component={RouterLink}
                                to={SIGNUP}
                                size="large"
                                variant="contained"
                                endIcon={<ArrowForwardRoundedIcon sx={{ "[dir=rtl] &": { transform: "scaleX(-1)" } }} />}
                                sx={{ bgcolor: "#fff", color: NAVY, fontWeight: 800, px: 3, py: 1.4, borderRadius: "14px", "&:hover": { bgcolor: "#E0E7FF" } }}
                            >
                                {hero.start}
                            </Button>
                            <Button
                                onClick={onExplore}
                                size="large"
                                variant="outlined"
                                sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.4)", fontWeight: 700, px: 3, py: 1.4, borderRadius: "14px", "&:hover": { borderColor: "#fff", bgcolor: "rgba(255,255,255,0.06)" } }}
                            >
                                {hero.explore}
                            </Button>
                        </Stack>
                        <Button component={RouterLink} to="/login" sx={{ mt: 1.5, color: "rgba(255,255,255,0.75)", fontWeight: 600, px: 0, "&:hover": { color: "#fff", bgcolor: "transparent" } }}>
                            {hero.login}
                        </Button>

                        <Stack direction="row" sx={{ mt: 4, gap: { xs: 3, sm: 5 }, flexWrap: "wrap" }}>
                            {hero.stats.map((stat) => (
                                <Box key={stat.label}>
                                    <Typography sx={{ fontWeight: 900, fontSize: "1.8rem", lineHeight: 1 }}>{stat.value}</Typography>
                                    <Typography sx={{ color: "rgba(255,255,255,0.65)", fontSize: "0.85rem", mt: 0.5 }}>{stat.label}</Typography>
                                </Box>
                            ))}
                        </Stack>
                    </Box>

                    {/* Floating service tiles */}
                    <Box aria-hidden="true" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(3, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: { xs: 1.5, md: 2 }, maxWidth: 480, mx: "auto", width: "100%" }}>
                        {SERVICES.map(({ id, color, Icon }, index) => (
                            <Box
                                key={id}
                                onClick={() => document.getElementById(`service-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                                sx={{
                                    "--r": `${[-4, 3, -2, 4, -3, 2, -1, 3][index]}deg`,
                                    // 8 tiles: 2 rows of 4; on phones (3 per row) the last one fills the end of the last row.
                                    gridColumn: index === SERVICES.length - 1 ? { xs: "span 2", sm: "auto" } : "auto",
                                    aspectRatio: index === SERVICES.length - 1 ? { xs: "2 / 1", sm: "1 / 1" } : "1 / 1",
                                    borderRadius: "22px",
                                    background: `linear-gradient(145deg, ${color}, ${alpha(color, 0.65)})`,
                                    boxShadow: `0 18px 40px ${alpha(color, 0.35)}`,
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 1,
                                    cursor: "pointer",
                                    transform: "rotate(var(--r))",
                                    animation: `${bob} ${4 + (index % 3)}s ease-in-out ${index * 0.3}s infinite`,
                                    transition: "filter .2s ease",
                                    "&:hover": { filter: "brightness(1.1)" },
                                    ...noMotion,
                                }}
                            >
                                <Icon sx={{ fontSize: { xs: 30, md: 38 }, color: "#fff" }} />
                                <Typography sx={{ fontSize: { xs: "0.7rem", md: "0.8rem" }, fontWeight: 800, textAlign: "center", px: 0.5, lineHeight: 1.2 }}>
                                    {text.page.services[id].name}
                                </Typography>
                            </Box>
                        ))}
                    </Box>
                </Box>
            </Container>
        </Box>
    );
}

/* ---------------- Service chips ---------------- */

function ServiceChips({ text }) {
    return (
        <Box sx={{ borderBottom: "1px solid", borderColor: "divider", bgcolor: "background.paper" }}>
            <Container maxWidth="lg">
                <Stack
                    direction="row"
                    sx={{ gap: 1, py: 1.5, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" }, justifyContent: { md: "center" } }}
                >
                    {SERVICES.map(({ id, color, Icon }) => (
                        <Button
                            key={id}
                            href={`#service-${id}`}
                            onClick={(event) => {
                                event.preventDefault();
                                document.getElementById(`service-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                            startIcon={<Icon sx={{ color }} />}
                            sx={{ flexShrink: 0, borderRadius: "999px", px: 1.75, color: "text.primary", fontWeight: 700, bgcolor: alpha(color, 0.07), "&:hover": { bgcolor: alpha(color, 0.14) } }}
                        >
                            {text.page.services[id].name}
                        </Button>
                    ))}
                </Stack>
            </Container>
        </Box>
    );
}

/* ---------------- One service ---------------- */

function ListBlock({ label, items, color }) {
    return (
        <Box sx={{ p: 2, borderRadius: "16px", bgcolor: "background.paper", border: "1px solid", borderColor: "divider" }}>
            <Typography sx={{ fontWeight: 800, fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: 0.5, color, mb: 1.25 }}>{label}</Typography>
            <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: "none" }}>
                {items.map((item) => (
                    <Stack key={item} component="li" direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
                        <CheckCircleRoundedIcon sx={{ fontSize: 18, color, mt: "2px", flexShrink: 0 }} />
                        <Typography sx={{ fontSize: "0.92rem", color: "text.secondary", lineHeight: 1.55 }}>{item}</Typography>
                    </Stack>
                ))}
            </Stack>
        </Box>
    );
}

function ServiceSection({ service, index, text }) {
    const { id, color, Icon } = service;
    const item = text.page.services[id];
    const [demoRef, , demoVisible] = useOnScreen(0.35);
    const flip = index % 2 === 1;

    return (
        <Box
            id={`service-${id}`}
            component="section"
            sx={{ scrollMarginTop: 120, py: { xs: 6, md: 9 }, bgcolor: flip ? "neutral.50" : "background.paper" }}
        >
            <Container maxWidth="lg">
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 4, md: 8 }, alignItems: "center" }}>
                    <Reveal sx={{ order: { md: flip ? 2 : 1 } }}>
                        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2 }}>
                            <Box sx={{ width: 52, height: 52, borderRadius: "16px", display: "grid", placeItems: "center", color: "#fff", background: `linear-gradient(145deg, ${color}, ${alpha(color, 0.7)})`, boxShadow: `0 10px 24px ${alpha(color, 0.3)}` }}>
                                <Icon />
                            </Box>
                            <Typography sx={{ fontWeight: 800, color, fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: 1 }}>
                                {String(index + 1).padStart(2, "0")}
                            </Typography>
                        </Stack>
                        <Typography component="h2" sx={{ fontWeight: 900, fontSize: { xs: "1.8rem", md: "2.3rem" }, letterSpacing: "-0.02em", lineHeight: 1.15 }}>
                            {item.name}
                        </Typography>
                        <Typography sx={{ mt: 1, fontWeight: 700, fontSize: { xs: "1.05rem", md: "1.15rem" }, color }}>{item.tagline}</Typography>
                        <Typography sx={{ mt: 1.5, color: "text.secondary", lineHeight: 1.8 }}>{item.text}</Typography>

                        <Box sx={{ mt: 3, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.5 }}>
                            <ListBlock label={text.page.seekLabel} items={item.seek} color={color} />
                            <ListBlock label={text.page.offerLabel} items={item.offer} color={color} />
                        </Box>

                        <Button
                            component={RouterLink}
                            to={SIGNUP}
                            variant="contained"
                            disableElevation
                            endIcon={<ArrowForwardRoundedIcon sx={{ "[dir=rtl] &": { transform: "scaleX(-1)" } }} />}
                            sx={{ mt: 3, bgcolor: color, borderRadius: "12px", fontWeight: 800, px: 2.5, py: 1.1, "&:hover": { bgcolor: color, filter: "brightness(0.92)" } }}
                        >
                            {text.page.open.replace("{{name}}", item.name)}
                        </Button>
                    </Reveal>

                    <Reveal delay={0.15} sx={{ order: { md: flip ? 1 : 2 } }}>
                        <Box ref={demoRef}>
                            <ServiceDemo id={id} demo={item.demo} color={color} active={demoVisible} example={text.page.example} />
                        </Box>
                    </Reveal>
                </Box>
            </Container>
        </Box>
    );
}

/* ---------------- Page ---------------- */

export default function ServicesPage() {
    const { i18n } = useTranslation();
    const text = getDiscoverContent(i18n.resolvedLanguage || i18n.language);
    const page = text.page;

    useEffect(() => {
        const previous = document.title;
        document.title = `${page.title} | MultiServices`;
        return () => {
            document.title = previous;
        };
    }, [page.title]);

    const explore = () => document.getElementById("services-list")?.scrollIntoView({ behavior: "smooth", block: "start" });

    return (
        <Box sx={{ bgcolor: "background.paper" }}>
            <Hero text={text} onExplore={explore} />

            <Box id="services-list" sx={{ scrollMarginTop: 100 }}>
                <ServiceChips text={text} />
                {SERVICES.map((service, index) => (
                    <ServiceSection key={service.id} service={service} index={index} text={text} />
                ))}
            </Box>

            {/* Coming soon (when a service is not open yet) */}
            {page.soon && (
            <Container maxWidth="lg" sx={{ py: { xs: 5, md: 6 } }}>
                <Reveal>
                    <Stack
                        direction={{ xs: "column", sm: "row" }}
                        spacing={2.5}
                        sx={{ alignItems: { sm: "center" }, p: { xs: 3, md: 4 }, borderRadius: "24px", border: "2px dashed", borderColor: alpha("#7C3AED", 0.35), bgcolor: alpha("#7C3AED", 0.04) }}
                    >
                        <Box sx={{ width: 56, height: 56, flexShrink: 0, borderRadius: "16px", display: "grid", placeItems: "center", bgcolor: alpha("#7C3AED", 0.12), color: "#7C3AED" }}>
                            <BusinessCenterRoundedIcon />
                        </Box>
                        <Box sx={{ flex: 1 }}>
                            <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }} useFlexGap>
                                <Typography component="h2" sx={{ fontWeight: 900, fontSize: "1.3rem" }}>{page.soon.title}</Typography>
                                <Box sx={{ px: 1.25, py: 0.25, borderRadius: "999px", bgcolor: "#7C3AED", color: "#fff", fontSize: "0.72rem", fontWeight: 800 }}>{page.soon.badge}</Box>
                            </Stack>
                            <Typography sx={{ color: "text.secondary", mt: 0.5 }}>{page.soon.text}</Typography>
                        </Box>
                    </Stack>
                </Reveal>
            </Container>
            )}

            {/* How it works */}
            <Box sx={{ py: { xs: 6, md: 9 }, bgcolor: "neutral.50" }}>
                <Container maxWidth="lg">
                    <SectionTitle>{page.how.title}</SectionTitle>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" }, gap: 2.5 }}>
                        {page.how.steps.map((step, index) => {
                            const StepIcon = STEP_ICONS[index];
                            return (
                                <Reveal key={step.title} delay={index * 0.12}>
                                    <Box sx={{ height: "100%", p: 3, borderRadius: "20px", bgcolor: "background.paper", border: "1px solid", borderColor: "divider", position: "relative", overflow: "hidden" }}>
                                        <Typography aria-hidden="true" sx={{ position: "absolute", insetInlineEnd: 16, top: 2, fontSize: "4.5rem", fontWeight: 900, color: alpha(NAVY, 0.06), lineHeight: 1 }}>
                                            {index + 1}
                                        </Typography>
                                        <Box sx={{ width: 46, height: 46, borderRadius: "14px", display: "grid", placeItems: "center", bgcolor: alpha("#2563EB", 0.1), color: "#2563EB", mb: 2 }}>
                                            <StepIcon />
                                        </Box>
                                        <Typography sx={{ fontWeight: 800, fontSize: "1.1rem" }}>{step.title}</Typography>
                                        <Typography sx={{ color: "text.secondary", mt: 0.75, lineHeight: 1.7 }}>{step.text}</Typography>
                                    </Box>
                                </Reveal>
                            );
                        })}
                    </Box>
                </Container>
            </Box>

            {/* Why */}
            <Box sx={{ py: { xs: 6, md: 9 } }}>
                <Container maxWidth="lg">
                    <SectionTitle>{page.why.title}</SectionTitle>
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" }, gap: { xs: 1.5, md: 2.5 } }}>
                        {page.why.items.map((item, index) => {
                            const WhyIcon = WHY_ICONS[index];
                            const color = SERVICES[index].color;
                            return (
                                <Reveal key={item.title} delay={(index % 3) * 0.1}>
                                    <Box sx={{ height: "100%", p: { xs: 2, md: 3 }, borderRadius: "20px", border: "1px solid", borderColor: "divider", transition: "transform .2s ease, box-shadow .2s ease", "&:hover": { transform: "translateY(-3px)", boxShadow: "0 14px 30px rgba(15,23,42,0.08)" } }}>
                                        <WhyIcon sx={{ color, fontSize: 30 }} />
                                        <Typography sx={{ fontWeight: 800, mt: 1.25, fontSize: { xs: "0.95rem", md: "1.05rem" } }}>{item.title}</Typography>
                                        <Typography sx={{ color: "text.secondary", mt: 0.5, fontSize: { xs: "0.85rem", md: "0.95rem" }, lineHeight: 1.6 }}>{item.text}</Typography>
                                    </Box>
                                </Reveal>
                            );
                        })}
                    </Box>
                </Container>
            </Box>

            {/* FAQ */}
            <Box sx={{ py: { xs: 6, md: 9 }, bgcolor: "neutral.50" }}>
                <Container maxWidth="md">
                    <SectionTitle>{page.faq.title}</SectionTitle>
                    <Stack spacing={1.25}>
                        {page.faq.items.map((item) => (
                            <Accordion key={item.q} disableGutters elevation={0} sx={{ borderRadius: "16px !important", border: "1px solid", borderColor: "divider", "&::before": { display: "none" } }}>
                                <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 2.5, py: 0.5 }}>
                                    <Typography sx={{ fontWeight: 700 }}>{item.q}</Typography>
                                </AccordionSummary>
                                <AccordionDetails sx={{ px: 2.5, pt: 0, pb: 2.5 }}>
                                    <Typography sx={{ color: "text.secondary", lineHeight: 1.75 }}>{item.a}</Typography>
                                </AccordionDetails>
                            </Accordion>
                        ))}
                    </Stack>
                </Container>
            </Box>

            {/* Final call to action */}
            <Box sx={{ py: { xs: 7, md: 10 }, color: "#fff", textAlign: "center", background: `linear-gradient(135deg, ${NAVY} 0%, #2563EB 60%, #DB2777 130%)` }}>
                <Container maxWidth="sm">
                    <Typography component="h2" sx={{ fontWeight: 900, fontSize: { xs: "1.9rem", md: "2.6rem" }, letterSpacing: "-0.02em" }}>{page.cta.title}</Typography>
                    <Typography sx={{ mt: 1.25, color: "rgba(255,255,255,0.85)", fontSize: "1.05rem" }}>{page.cta.text}</Typography>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 4, justifyContent: "center" }}>
                        <Button component={RouterLink} to={SIGNUP} size="large" variant="contained" sx={{ bgcolor: "#fff", color: NAVY, fontWeight: 800, px: 3.5, py: 1.4, borderRadius: "14px", "&:hover": { bgcolor: "#E0E7FF" } }}>
                            {page.hero.start}
                        </Button>
                        <Button component={RouterLink} to="/contact" size="large" sx={{ color: "#fff", fontWeight: 700, px: 3, py: 1.4, borderRadius: "14px", "&:hover": { bgcolor: "rgba(255,255,255,0.1)" } }}>
                            {page.cta.contact}
                        </Button>
                    </Stack>
                </Container>
            </Box>
        </Box>
    );
}
